import { NextResponse } from "next/server";

/** 契约规定的统一响应体：code 为 0 才代表成功 */
export type ApiBody<T> = { code: number; message: string; data: T | null };

export function ok<T>(data: T): NextResponse<ApiBody<T>> {
  return NextResponse.json({ code: 0, message: "success", data });
}

export function fail(code: number, message: string): NextResponse<ApiBody<null>> {
  return NextResponse.json({ code, message, data: null }, { status: code });
}

/** 业务异常：抛出后由 withApi 统一转成失败响应 */
export class ApiError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

export const badRequest = (message: string) => new ApiError(400, message);
export const unauthorized = (message = "登录已失效，请重新登录") => new ApiError(401, message);
export const forbidden = (message = "没有访问权限") => new ApiError(403, message);
export const notFound = (message = "数据不存在") => new ApiError(404, message);
export const conflict = (message: string) => new ApiError(409, message);

/** 统一异常处理：任何异常都返回 {code,message,data} */
export async function withApi<T>(handler: () => Promise<NextResponse<ApiBody<T>>>) {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) return fail(error.code, error.message);
    const message = error instanceof Error ? error.message : "服务器开小差了";
    console.error("[api]", error);
    return fail(500, message);
  }
}
