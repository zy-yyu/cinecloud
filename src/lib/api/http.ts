import type { NextRequest } from "next/server";
import { badRequest } from "./result";

/** 读取 JSON 请求体；空体返回 {} */
export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    const text = await req.text();
    if (!text) return {} as T;
    return JSON.parse(text) as T;
  } catch {
    throw badRequest("请求体不是合法的 JSON");
  }
}

export function queryInt(req: NextRequest, key: string): number | undefined {
  const raw = req.nextUrl.searchParams.get(key);
  if (raw === null || raw === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.trunc(value) : undefined;
}

export function requireInt(value: unknown, label: string): number {
  const num = Number(value);
  if (!Number.isFinite(num)) throw badRequest(`${label} 必须是数字`);
  return Math.trunc(num);
}

export function requireString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "") throw badRequest(`${label} 不能为空`);
  return value.trim();
}

/** 分页参数：pageNo 从 1 开始 */
export function paging(req: NextRequest, defaultSize = 10) {
  const pageNo = Math.max(1, queryInt(req, "pageNo") ?? 1);
  const pageSize = Math.min(100, Math.max(1, queryInt(req, "pageSize") ?? defaultSize));
  return { pageNo, pageSize, skip: (pageNo - 1) * pageSize, take: pageSize };
}

/** 金额统一两位小数，避免浮点误差进库 */
export function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** 时间格式 yyyy-MM-dd HH:mm:ss */
export function formatDateTime(value: Date | null | undefined): string | null {
  if (!value) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

export function formatDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}
