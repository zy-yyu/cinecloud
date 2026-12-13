import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "BAD_REQUEST"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "INTERNAL";

const DEFAULT_CODES: Record<number, ApiErrorCode> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  413: "PAYLOAD_TOO_LARGE",
  415: "UNSUPPORTED_MEDIA_TYPE",
  500: "INTERNAL",
};

/**
 * 统一的 API 错误响应：{ error: { code, message }, requestId }
 *
 * 之前各处要么返回纯文本、要么返回 { error: "..." }，客户端得写两套解析。
 * code 是稳定的机器可读标识，message 面向人。
 */
export function apiError(status: number, message: string, code?: ApiErrorCode): NextResponse {
  return NextResponse.json(
    { error: { code: code ?? DEFAULT_CODES[status] ?? "INTERNAL", message } },
    { status, headers: { "cache-control": "no-store" } },
  );
}

