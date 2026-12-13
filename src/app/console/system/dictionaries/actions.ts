"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { recordAudit } from "@/lib/audit";
import { parseItemLines } from "@/lib/dictionary";

const CODE_RE = /^[a-z][a-z0-9-]{1,63}$/;



export async function createDictionaryAction(formData: FormData): Promise<void> {
  const session = await requirePermission("system");

  const code = String(formData.get("code") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!CODE_RE.test(code)) redirect(`/console/system/dictionaries?error=${encodeURIComponent("编码需为小写字母开头，可含数字与短横线")}`);
  if (!name) redirect(`/console/system/dictionaries?error=${encodeURIComponent("名称不能为空")}`);

  const exists = await prisma.dictionary.findUnique({
    where: { tenantId_code: { tenantId: session.tenant.id, code } },
    select: { id: true },
  });
  if (exists) redirect(`/console/system/dictionaries?error=${encodeURIComponent(`编码 ${code} 已存在`)}`);

  const created = await prisma.dictionary.create({
    data: {
      tenantId: session.tenant.id,
      code,
      name,
      description: description || null,
    },
    select: { id: true },
  });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "DICTIONARY_SAVE",
    resource: "dictionary",
    resourceId: code,
    detail: { created: true },
  });

  revalidatePath("/console/system/dictionaries");
  redirect(`/console/system/dictionaries/${created.id}`);
}

export async function saveDictionaryItemsAction(formData: FormData): Promise<void> {
  const session = await requirePermission("system");

  const id = String(formData.get("id") ?? "");
  const lines = String(formData.get("items") ?? "");
  if (!id) redirect(`/console/system/dictionaries?error=${encodeURIComponent("缺少字典 id")}`);

  const dictionary = await prisma.dictionary.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { id: true, code: true },
  });
  if (!dictionary) redirect(`/console/system/dictionaries?error=${encodeURIComponent("字典不存在")}`);

  const items = parseItemLines(lines);
  const values = new Set(items.map((item) => item.value));
  if (values.size !== items.length) {
    redirect(`/console/system/dictionaries/${id}?error=${encodeURIComponent(`存在重复的值`)}`);
  }

  await prisma.$transaction([
    prisma.dictionaryItem.deleteMany({ where: { dictionaryId: id } }),
    ...(items.length > 0
      ? [
          prisma.dictionaryItem.createMany({
            data: items.map((item) => ({ ...item, dictionaryId: id })),
          }),
        ]
      : []),
  ]);

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "DICTIONARY_SAVE",
    resource: "dictionary",
    resourceId: dictionary.code,
    detail: { items: items.length },
  });

  revalidatePath(`/console/system/dictionaries/${id}`);
  redirect(`/console/system/dictionaries/${id}?saved=1`);
}

export async function deleteDictionaryAction(formData: FormData): Promise<void> {
  const session = await requirePermission("system");
  const id = String(formData.get("id") ?? "");

  const dictionary = await prisma.dictionary.findFirst({
    where: { id, tenantId: session.tenant.id },
    select: { code: true },
  });
  if (!dictionary) redirect(`/console/system/dictionaries?error=${encodeURIComponent("字典不存在")}`);

  await prisma.dictionary.delete({ where: { id } });

  await recordAudit({
    tenantId: session.tenant.id,
    userId: session.user.id,
    action: "DICTIONARY_SAVE",
    resource: "dictionary",
    resourceId: dictionary.code,
    detail: { deleted: true },
  });

  revalidatePath("/console/system/dictionaries");
  redirect("/console/system/dictionaries?deleted=1");
}
