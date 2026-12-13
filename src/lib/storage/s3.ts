import { signRequest, sha256Hex } from "./s3-sign";

export type S3Config = {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** MinIO 与部分私有部署需要路径风格；阿里云 OSS / AWS 用虚拟主机风格 */
  pathStyle: boolean;
};

function readConfig(): S3Config | null {
  const bucket = process.env.S3_BUCKET?.trim();
  const endpoint = process.env.S3_ENDPOINT?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !endpoint || !accessKeyId || !secretAccessKey) return null;

  return {
    endpoint,
    bucket,
    region: process.env.S3_REGION?.trim() || "us-east-1",
    accessKeyId,
    secretAccessKey,
    pathStyle: process.env.S3_PATH_STYLE === "1" || process.env.S3_PATH_STYLE === "true",
  };
}

/** 构造对象 URL：路径风格把桶放在路径里，虚拟主机风格放在域名里 */
export function objectUrl(config: S3Config, key: string): string {
  const base = new URL(config.endpoint);
  if (config.pathStyle) {
    return `${base.origin}/${config.bucket}/${key}`;
  }
  return `${base.protocol}//${config.bucket}.${base.host}/${key}`;
}

function requireConfig(): S3Config {
  const config = readConfig();
  if (!config) throw new Error("对象存储未配置（缺少 S3_* 环境变量）");
  return config;
}

function authHeaders(method: string, url: string, payloadHash: string, extra: Record<string, string> = {}) {
  const config = requireConfig();
  const signed = signRequest({
    method,
    url,
    region: config.region,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    headers: extra,
    payloadHash,
  });
  return { ...signed.headers, Authorization: signed.authorization };
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  const config = requireConfig();
  const url = objectUrl(config, key);
  const payloadHash = sha256Hex(body);

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      ...authHeaders("PUT", url, payloadHash, { "content-type": contentType }),
      "content-length": String(body.byteLength),
    },
    body: new Uint8Array(body),
  });

  if (!res.ok) {
    throw new Error(`对象存储写入失败：${res.status} ${(await res.text()).slice(0, 200)}`);
  }
}

export async function getObject(key: string): Promise<Buffer> {
  const config = requireConfig();
  const url = objectUrl(config, key);
  const payloadHash = sha256Hex("");

  const res = await fetch(url, { method: "GET", headers: authHeaders("GET", url, payloadHash) });
  if (!res.ok) throw new Error(`对象存储读取失败：${res.status}`);

  return Buffer.from(await res.arrayBuffer());
}

export async function objectExists(key: string): Promise<boolean> {
  const config = requireConfig();
  const url = objectUrl(config, key);
  const payloadHash = sha256Hex("");

  const res = await fetch(url, { method: "HEAD", headers: authHeaders("HEAD", url, payloadHash) });
  return res.ok;
}
