import { describe, expect, it } from "vitest";
import { isSafeKey, sanitizeFilename } from "./index";

describe("isSafeKey", () => {
  it("接受 年/月/uuid.ext 结构", () => {
    expect(isSafeKey("2026/12/3f2a9c1e-0b7d-4c55-9a1e-2f7b8c9d0e1f.pdf")).toBe(true);
    expect(isSafeKey("2026/12/3f2a9c1e-0b7d-4c55-9a1e-2f7b8c9d0e1f")).toBe(true);
  });

  it("拒绝路径穿越", () => {
    expect(isSafeKey("../../etc/passwd")).toBe(false);
    expect(isSafeKey("2026/12/../../../etc/passwd")).toBe(false);
    expect(isSafeKey("/etc/passwd")).toBe(false);
  });

  it("拒绝可疑文件名与错误年份格式", () => {
    expect(isSafeKey("2026/12/shell.sh")).toBe(false);
    expect(isSafeKey("26/12/3f2a9c1e-0b7d-4c55-9a1e-2f7b8c9d0e1f.pdf")).toBe(false);
  });
});

describe("sanitizeFilename", () => {
  it("去掉路径部分", () => {
    expect(sanitizeFilename("C:\\tmp\\证明.pdf")).toBe("证明.pdf");
    expect(sanitizeFilename("/var/tmp/a.png")).toBe("a.png");
  });

  it("替换危险字符", () => {
    expect(sanitizeFilename('a<b>c:d"e|f?.pdf')).toBe("a_b_c_d_e_f_.pdf");
  });

  it("空名回退为占位", () => {
    expect(sanitizeFilename("")).toBe("未命名文件");
  });

  it("限制长度", () => {
    expect(sanitizeFilename("x".repeat(200) + ".pdf").length).toBeLessThanOrEqual(120);
  });
});
