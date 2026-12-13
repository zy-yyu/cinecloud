import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getObject, putObject } from "./s3";

/**
 * 存储驱动：
 * - local：写本地磁盘（默认，单机部署够用）
 * - s3：S3 兼容对象存储（阿里云 OSS / MinIO / AWS），多实例部署必须用它
 */
function storageDriver(): "local" | "s3" {
  return process.env.STORAGE_DRIVER?.trim() === "s3" ? "s3" : "local";
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** 允许上传的类型；宁可少放，也不要让可执行文件进来 */
export const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
]);

export const ALLOWED_EXTENSIONS = new Set([
  ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif",
  ".txt", ".doc", ".docx", ".xls", ".xlsx", ".zip",
]);

export function uploadRoot(): string {
  return process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
}

/** 只允许 `年/月/uuid.ext` 这种相对路径，防止越权读取 */
export function isSafeKey(key: string): boolean {
  return /^\d{4}\/\d{2}\/[a-f0-9-]{36}(\.[a-z0-9]{1,10})?$/.test(key);
}

export type SavedUpload = { storageKey: string; size: number };

export async function saveUpload(file: File): Promise<SavedUpload> {
  const now = new Date();
  if (storageDriver() === "s3") {
    const ext = path.extname(file.name).toLowerCase();
    const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await putObject(key, buffer, file.type || "application/octet-stream");
    return { storageKey: key, size: buffer.byteLength };
  }

  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dir = path.join(uploadRoot(), year, month);
  await mkdir(dir, { recursive: true });

  const ext = path.extname(file.name).toLowerCase();
  const key = `${randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  await writeFile(path.join(dir, key), buffer);

  return { storageKey: `${year}/${month}/${key}`, size: buffer.byteLength };
}

export async function readUpload(storageKey: string): Promise<Buffer> {
  if (!isSafeKey(storageKey)) throw new Error("非法存储路径");
  if (storageDriver() === "s3") return getObject(storageKey);
  return readFile(path.join(uploadRoot(), storageKey));
}


/** 把用户上传的文件名收敛成安全的形式，仅用于展示与下载头 */
export function sanitizeFilename(name: string): string {
  // 先统一分隔符再取最后一段：Linux 下 path.basename 不认 Windows 的反斜杠
  const normalized = name.replace(/\\/g, "/");
  const lastSegment = normalized.split("/").filter(Boolean).pop() ?? normalized;
  const base = lastSegment.replace(/[\\/:*?"<>|]/g, "_").trim();
  return base.slice(0, 120) || "未命名文件";
}
