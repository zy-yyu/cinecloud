import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { ALLOWED_EXTENSIONS, ALLOWED_MIME, MAX_UPLOAD_BYTES, sanitizeFilename, saveUpload } from "@/lib/storage";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "登录已失效，请重新登录" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "请求格式不正确" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "没有收到文件" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "文件为空" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "文件超过 10MB 限制" }, { status: 413 });
  }

  const lowerName = file.name.toLowerCase();
  const ext = lowerName.slice(lowerName.lastIndexOf("."));
  if (!ALLOWED_MIME.has(file.type) || !ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      { error: "不支持的文件类型，请上传 PDF、图片、Office 文档或压缩包" },
      { status: 415 },
    );
  }

  const saved = await saveUpload(file);

  const attachment = await prisma.attachment.create({
    data: {
      tenantId: session.tenant.id,
      uploaderId: session.user.id,
      filename: sanitizeFilename(file.name),
      mimeType: file.type,
      size: saved.size,
      storageKey: saved.storageKey,
    },
    select: { id: true, filename: true, size: true },
  });

  return NextResponse.json({
    id: attachment.id,
    name: attachment.filename,
    size: attachment.size,
    url: `/api/files/${attachment.id}`,
  });
}
