import { describe, expect, it } from "vitest";
import { signRequest } from "./s3-sign";

/**
 * AWS 官方示例（"Example: GET Object"）：
 * 用同一组输入必须算出同一个签名，否则说明规范化过程有偏差。
 */
describe("signRequest（AWS 官方测试向量）", () => {
  it("GET 请求的签名与文档一致", () => {
    const result = signRequest({
      method: "GET",
      url: "https://examplebucket.s3.amazonaws.com/test.txt",
      region: "us-east-1",
      accessKeyId: "AKIAIOSFODNN7EXAMPLE",
      secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
      headers: { range: "bytes=0-9" },
      payloadHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      date: new Date("2013-05-24T00:00:00Z"),
    });

    expect(result.authorization).toContain(
      "Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });

  it("签名头包含 host 与 x-amz-date", () => {
    const result = signRequest({
      method: "PUT",
      url: "https://bucket.s3.amazonaws.com/a.txt",
      region: "us-east-1",
      accessKeyId: "AK",
      secretAccessKey: "SK",
      date: new Date("2026-01-01T00:00:00Z"),
    });

    expect(result.headers["x-amz-date"]).toBe("20260101T000000Z");
    expect(result.headers.host).toBe("bucket.s3.amazonaws.com");
    expect(result.authorization).toContain("SignedHeaders=host;x-amz-content-sha256;x-amz-date");
  });

  it("不同密钥得到不同签名", () => {
    const base = {
      method: "GET" as const,
      url: "https://bucket.s3.amazonaws.com/a.txt",
      region: "us-east-1",
      accessKeyId: "AK",
      date: new Date("2026-01-01T00:00:00Z"),
    };
    const a = signRequest({ ...base, secretAccessKey: "SK1" });
    const b = signRequest({ ...base, secretAccessKey: "SK2" });
    expect(a.authorization).not.toBe(b.authorization);
  });
});
