import { NextRequest } from "next/server";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { MAX_UPLOAD_BYTES, saveUpload } from "@/lib/storage";

/** POST /api/upload —— 工单证据图片（员工/运营/管理员） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    await requireRole(req, 3, 2, 9);

    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw badRequest("请选择要上传的图片");
    if (file.size > MAX_UPLOAD_BYTES) throw badRequest("图片不能超过 5MB");

    try {
      return ok(await saveUpload(file));
    } catch (error) {
      throw badRequest(error instanceof Error ? error.message : "上传失败");
    }
  });
}
