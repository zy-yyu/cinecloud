import { describe, expect, it } from "vitest";
import { buildMessage, encodeHeader, formatAddress } from "./message";

function decodeBody(message: string): string {
  const [, body] = message.split("\r\n\r\n");
  return Buffer.from(body, "base64").toString("utf8");
}

describe("encodeHeader", () => {
  it("纯 ASCII 保持不变", () => {
    expect(encodeHeader("Hello World")).toBe("Hello World");
  });

  it("中文按 RFC 2047 编码", () => {
    const encoded = encodeHeader("待办：辅导员审批");
    expect(encoded.startsWith("=?UTF-8?B?")).toBe(true);
    expect(Buffer.from(encoded.slice(10, -2), "base64").toString("utf8")).toBe("待办：辅导员审批");
  });
});

describe("formatAddress", () => {
  it("带名字的地址会编码名字部分", () => {
    expect(formatAddress("张三 <a@b.com>")).toMatch(/^=\?UTF-8\?B\?.+\?= <a@b\.com>$/);
  });

  it("纯地址原样返回", () => {
    expect(formatAddress("a@b.com")).toBe("a@b.com");
  });
});

describe("buildMessage", () => {
  it("生成标准头与 base64 正文", () => {
    const message = buildMessage({
      from: "系统 <no-reply@demo.edu>",
      to: "student@demo.edu",
      subject: "待办：辅导员审批",
      text: "「请假审批」有一条新的待办等你处理",
      date: new Date("2026-12-08T01:00:00Z"),
    });

    expect(message.startsWith("From: ")).toBe(true);
    expect(message).toContain("To: student@demo.edu");
    expect(message).toContain("Subject: =?UTF-8?B?");
    expect(message).toContain("Content-Transfer-Encoding: base64");
    expect(message).toContain("MIME-Version: 1.0");

    expect(decodeBody(message)).toBe("「请假审批」有一条新的待办等你处理");
  });
});
