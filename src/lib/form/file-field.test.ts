import { describe, expect, it } from "vitest";
import { FIELD_TYPES, validateValues, type FormSchema } from "./schema";

function schemaWithFile(required: boolean): FormSchema {
  return {
    title: "附件测试",
    fields: [
      { id: "name", type: "text", label: "姓名", required: true },
      { id: "proof", type: "file", label: "证明材料", required },
    ],
  };
}

describe("文件字段", () => {
  it("字段类型里包含 file", () => {
    expect(FIELD_TYPES).toContain("file");
  });

  it("必填时为空报错", () => {
    const result = validateValues(schemaWithFile(true), { name: "张三" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.proof).toContain("证明材料");
  });

  it("非必填时为空通过", () => {
    const result = validateValues(schemaWithFile(false), { name: "张三" });
    expect(result.ok).toBe(true);
  });

  it("接受合法的附件 id", () => {
    const result = validateValues(schemaWithFile(true), {
      name: "张三",
      proof: "cmxyz1234567890abcdefgh",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.proof).toBe("cmxyz1234567890abcdefgh");
  });

  it("拒绝非法 id", () => {
    const result = validateValues(schemaWithFile(true), { name: "张三", proof: "../../etc/passwd" });
    expect(result.ok).toBe(false);
  });
});
