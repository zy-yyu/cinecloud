import { createHash, createHmac } from "node:crypto";

/** 十六进制 SHA-256 */
export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

export function amzDate(date = new Date()): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, ""); // 20230524T000000Z
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

export type SignedRequestInput = {
  method: string;
  /** 形如 https://bucket.s3.amazonaws.com/test.txt */
  url: string;
  region: string;
  service?: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** 额外需要参与签名的头（不含 host / x-amz-*，由本函数补齐） */
  headers?: Record<string, string>;
  payloadHash?: string;
  date?: Date;
};

/**
 * 生成 AWS Signature V4 的 Authorization 头。
 * 只签名 host、x-amz-content-sha256、x-amz-date 与调用方提供的头。
 */
export function signRequest(input: SignedRequestInput): {
  headers: Record<string, string>;
  authorization: string;
} {
  const service = input.service ?? "s3";
  const payloadHash = input.payloadHash ?? sha256Hex("");
  const { amzDate: stamp, dateStamp } = amzDate(input.date);

  const url = new URL(input.url);
  const canonicalUri = url.pathname || "/";
  const canonicalQuery = [...url.searchParams.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");

  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": stamp,
    ...Object.fromEntries(
      Object.entries(input.headers ?? {}).map(([key, value]) => [key.toLowerCase(), value]),
    ),
  };

  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${headers[name].trim()}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");

  const canonicalRequest = [
    input.method.toUpperCase(),
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${input.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    stamp,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${input.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, input.region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return {
    headers,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}
