import { describe, expect, it } from "vitest";
import { __MOD__InputSchema } from "./schema";

const base = { title: "示例标题", status: "OPEN" as const };

describe("__CN__校验", () => {
  it("接受合法输入", () => {
    expect(__MOD__InputSchema.safeParse(base).success).toBe(true);
  });

  it("标题必填", () => {
    expect(__MOD__InputSchema.safeParse({ ...base, title: "   " }).success).toBe(false);
  });

  it("状态只接受两个值", () => {
    expect(__MOD__InputSchema.safeParse({ ...base, status: "X" }).success).toBe(false);
  });
});
