import { describe, expect, it } from "vitest";
import { objectUrl, type S3Config } from "./s3";

const base: S3Config = {
  endpoint: "https://s3.oss-cn-hangzhou.aliyuncs.com",
  bucket: "cinecloud-files",
  region: "cn-hangzhou",
  accessKeyId: "ak",
  secretAccessKey: "sk",
  pathStyle: false,
};

describe("objectUrl", () => {
  it("虚拟主机风格把桶放进域名", () => {
    expect(objectUrl(base, "2026/12/a.png")).toBe(
      "https://cinecloud-files.s3.oss-cn-hangzhou.aliyuncs.com/2026/12/a.png",
    );
  });

  it("路径风格把桶放进路径", () => {
    expect(objectUrl({ ...base, pathStyle: true }, "2026/12/a.png")).toBe(
      "https://s3.oss-cn-hangzhou.aliyuncs.com/cinecloud-files/2026/12/a.png",
    );
  });
});
