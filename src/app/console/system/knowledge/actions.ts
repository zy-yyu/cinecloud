"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import { chunkText } from "@/lib/ai/chunker";

const PATH = "/console/system/knowledge";

/** 入库或更新：正文切片后与文档一起写入，检索用的就是这些切片 */
export async function saveKnowledgeDocumentAction(formData: FormData): Promise<void> {
  const session = await requirePermission("system");

  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();

  if (!title) redirect(`${PATH}?error=${encodeURIComponent(`标题不能为空`)}`);
  if (content.length < 20) redirect(`${PATH}?error=${encodeURIComponent(`正文太短，至少 20 个字`)}`);

  const chunks = chunkText(content);
  const chunkRows = chunks.map((text, index) => ({
    tenantId: session.tenant.id,
    seq: index,
    content: text,
  }));

  // 更新时先清空旧切片再写入：否则新旧混在一起，检索会命中过期内容
  const doc = id
    ? await prisma.knowledgeDocument.update({
        where: { id },
        data: {
          title,
          category: category || null,
          content,
          chunks: { deleteMany: {}, create: chunkRows },
        },
        select: { id: true, _count: { select: { chunks: true } } },
      })
    : await prisma.knowledgeDocument.create({
        data: {
          tenantId: session.tenant.id,
          title,
          category: category || null,
          content,
          chunks: { create: chunkRows },
        },
        select: { id: true, _count: { select: { chunks: true } } },
      });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "KNOWLEDGE_SAVE",
    resource: "knowledge",
    resourceId: doc.id,
    detail: { title, chunks: doc._count.chunks, updated: Boolean(id) },
  });

  revalidatePath(PATH);
  const verb = id ? "已更新" : "已入库";
  redirect(`${PATH}?ok=${encodeURIComponent(`《${title}》${verb}，切成 ${doc._count.chunks} 段`)}`);
}

export async function deleteKnowledgeDocumentAction(formData: FormData): Promise<void> {
  const session = await requirePermission("system");
  const id = String(formData.get("id") ?? "");

  const doc = await prisma.knowledgeDocument.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { id: true, title: true },
  });
  if (!doc) redirect(`${PATH}?error=${encodeURIComponent(`文档不存在`)}`);

  await prisma.knowledgeDocument.delete({ where: { id: doc.id } });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "KNOWLEDGE_DELETE",
    resource: "knowledge",
    resourceId: doc.id,
    detail: { title: doc.title },
  });

  revalidatePath(PATH);
  redirect(`${PATH}?ok=${encodeURIComponent(`已删除《${doc.title}》`)}`);
}
