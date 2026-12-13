"use client";

/** 前端统一调用：自动带 X-Token、统一解包 {code,message,data} */
export type ApiBody<T> = { code: number; message: string; data: T | null };

const TOKEN_KEY = "cinecloud.token";
const USER_KEY = "cinecloud.user";

export type SessionUser = {
  userId: number;
  userName: string;
  userType: number;
  cinemaId: number | null;
  roleName: string;
  phone?: string | null;
};

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getSession(): SessionUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: SessionUser): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export class ApiClientError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}

export async function api<T>(path: string, init?: RequestInit & { query?: Record<string, string | number | undefined> }): Promise<T> {
  const url = new URL(path, window.location.origin);
  if (init?.query) {
    for (const [key, value] of Object.entries(init.query)) {
      if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
    }
  }

  const token = getToken();
  const response = await fetch(url.toString(), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Token": token } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  let body: ApiBody<T> | null = null;
  try {
    body = (await response.json()) as ApiBody<T>;
  } catch {
    body = null;
  }

  if (!body) throw new ApiClientError(response.status, "服务返回格式异常");
  if (body.code !== 0) {
    if (body.code === 401 && typeof window !== "undefined") {
      clearSession();
    }
    throw new ApiClientError(body.code, body.message);
  }
  return body.data as T;
}

/** 金额展示：两位小数 */
export function yuan(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return num.toFixed(2);
}

/** 时间展示：yyyy-MM-dd HH:mm */
export function when(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getMonth() + 1}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function day(value: string | Date | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 带令牌拉取文件并触发下载（CSV 导出） */
export async function downloadCsv(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const response = await fetch(path, { headers: token ? { "X-Token": token } : {}, cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiBody<unknown> | null;
    throw new ApiClientError(response.status, body?.message ?? "导出失败");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fallbackName;
  link.click();
  URL.revokeObjectURL(url);
}

/** 上传图片（multipart，自动带令牌） */
export async function apiUpload(file: File): Promise<{ url: string; name: string }> {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);

  const response = await fetch("/api/upload", {
    method: "POST",
    headers: token ? { "X-Token": token } : {},
    body: form,
  });
  const body = (await response.json().catch(() => null)) as ApiBody<{ url: string; name: string }> | null;
  if (!body) throw new ApiClientError(response.status, "上传失败");
  if (body.code !== 0) throw new ApiClientError(body.code, body.message);
  return body.data as { url: string; name: string };
}
