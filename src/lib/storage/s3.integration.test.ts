import { createServer } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * 用进程内的 S3 模拟服务验证驱动的请求收发：
 * 路径、方法、签名头、请求体、状态码处理。
 * 签名算法本身由 s3-sign.test.ts 用 AWS 官方向量验证。
 */
const store = new Map<string, Buffer>();
let receiveCount = 0;
let lastAuth = "";
let lastContentType = "";

const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
  req.on("end", () => {
    receiveCount += 1;
    lastAuth = String(req.headers.authorization ?? "");
    lastContentType = String(req.headers["content-type"] ?? "");

    const key = decodeURIComponent((req.url ?? "/").replace(/^\/cinecloud-test\//, ""));

    if (!lastAuth.startsWith("AWS4-HMAC-SHA256")) {
      res.statusCode = 403;
      res.end("bad auth");
      return;
    }

    if (req.method === "PUT") {
      store.set(key, Buffer.concat(chunks));
      res.statusCode = 200;
      res.end();
      return;
    }
    if (req.method === "GET") {
      const body = store.get(key);
      if (!body) {
        res.statusCode = 404;
        res.end();
        return;
      }
      res.statusCode = 200;
      res.end(body);
      return;
    }
    if (req.method === "HEAD") {
      res.statusCode = store.has(key) ? 200 : 404;
      res.end();
      return;
    }
    res.statusCode = 405;
    res.end();
  });
});

let origin = "";

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  origin = `http://127.0.0.1:${port}`;

  process.env.STORAGE_DRIVER = "s3";
  process.env.S3_ENDPOINT = origin;
  process.env.S3_BUCKET = "cinecloud-test";
  process.env.S3_REGION = "us-east-1";
  process.env.S3_ACCESS_KEY_ID = "AKIATEST";
  process.env.S3_SECRET_ACCESS_KEY = "secret-test";
  process.env.S3_PATH_STYLE = "1";
});

afterAll(async () => {
  delete process.env.STORAGE_DRIVER;
  delete process.env.S3_ENDPOINT;
  delete process.env.S3_BUCKET;
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("S3 驱动", () => {
  it("上传后能读回相同内容", async () => {
    const { putObject, getObject } = await import("./s3");
    const payload = Buffer.from("hello object storage", "utf8");

    await putObject("2026/12/sample.txt", payload, "text/plain");
    expect(lastAuth.startsWith("AWS4-HMAC-SHA256")).toBe(true);
    expect(lastContentType).toBe("text/plain");

    const readBack = await getObject("2026/12/sample.txt");
    expect(readBack.equals(payload)).toBe(true);
  });

  it("exists 对已存在与不存在的对象分别返回 true / false", async () => {
    const { putObject, objectExists } = await import("./s3");
    await putObject("2026/12/exists.txt", Buffer.from("x"), "text/plain");

    expect(await objectExists("2026/12/exists.txt")).toBe(true);
    expect(await objectExists("2026/12/missing.txt")).toBe(false);
  });

  it("saveUpload 走对象存储并生成合法 key", async () => {
    const { saveUpload, readUpload, isSafeKey } = await import("./index");
    const file = new File([new Uint8Array([1, 2, 3])], "证明.pdf", { type: "application/pdf" });

    const saved = await saveUpload(file);
    expect(isSafeKey(saved.storageKey)).toBe(true);
    expect(saved.size).toBe(3);

    const content = await readUpload(saved.storageKey);
    expect(content.equals(Buffer.from([1, 2, 3]))).toBe(true);
    expect(receiveCount).toBeGreaterThan(0);
  });
});
