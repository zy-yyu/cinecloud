import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DIR = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type SavedFile = { name: string; url: string; size: number };

/** 保存上传图片，返回可直接访问的地址 */
export async function saveUpload(file: File): Promise<SavedFile> {
  const ext = EXT[file.type];
  if (!ext) throw new Error("只支持 PNG / JPG / WebP 图片");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("图片不能超过 5MB");

  const name = `${randomUUID()}.${ext}`;
  await mkdir(DIR, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(DIR, name), buffer);

  return { name, url: `/api/files/${name}`, size: file.size };
}

const NAME = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;

/** 按文件名读取，拒绝一切路径穿越 */
export async function readUpload(name: string): Promise<{ buffer: Buffer; type: string } | null> {
  if (!NAME.test(name)) return null;
  try {
    const buffer = await readFile(path.join(DIR, name));
    const type = name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg";
    return { buffer, type };
  } catch {
    return null;
  }
}
