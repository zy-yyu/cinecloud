import { describe, expect, it } from "vitest";
import { apiError } from "./api";

describe("apiError", () => {
  it("按状态码推导错误码", async () => {
    const res = apiError(401, "未登录");
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
    expect(body.error.message).toBe("未登录");
  });

  it("状态码可映射时给出对应 code", async () => {
    expect((await apiError(404, "x").json()).error.code).toBe("NOT_FOUND");
    expect((await apiError(413, "x").json()).error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("未知状态码回退为 INTERNAL", async () => {
    const body = await apiError(418, "我是茶壶").json();
    expect(body.error.code).toBe("INTERNAL");
  });

  it("可以显式指定错误码", async () => {
    const body = await apiError(400, "自定义", "FORBIDDEN").json();
    expect(body.error.code).toBe("FORBIDDEN");
  });

  it("禁止缓存", () => {
    expect(apiError(400, "x").headers.get("cache-control")).toBe("no-store");
  });
});
