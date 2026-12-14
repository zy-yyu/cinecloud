import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { paging, readJson } from "@/lib/api/http";
import { memberOf } from "@/lib/api/member";

/** GET /api/member/messages —— 我的站内信（最近 20 条 + 未读数） */
export async function GET(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);

    const msgType = Number(req.nextUrl.searchParams.get("msgType") ?? 0) || undefined;
    const unreadOnly = req.nextUrl.searchParams.get("unread") === "1";
    const { pageNo, pageSize, skip, take } = paging(req, 20);
    const where = { memberId: member.memberId, ...(msgType ? { msgType } : {}), ...(unreadOnly ? { readStatus: 0 } : {}) };
    const [list, unread, total] = await Promise.all([
      prisma.message.findMany({ where, orderBy: { createTime: "desc" }, skip, take }),
      prisma.message.count({ where: { ...where, readStatus: 0 } }),
      prisma.message.count({ where }),
    ]);

    return ok({
      total,
      pageNo,
      pageSize,
      unread,
      list: list.map((row) => ({ messageId: row.messageId, msgType: row.msgType, title: row.title, content: row.content, readStatus: row.readStatus, createTime: row.createTime })),
    });
  });
}

/** POST /api/member/messages —— 标为已读（不传 messageId 表示全部已读） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireRole(req, 1);
    const member = await memberOf(payload);
    const body = await readJson<{ messageId?: number }>(req);
    const messageId = Number(body.messageId ?? 0);

    if (messageId > 0) {
      const updated = await prisma.message.updateMany({
        where: { messageId, memberId: member.memberId },
        data: { readStatus: 1 },
      });
      if (updated.count === 0) throw badRequest("消息不存在");
    } else {
      await prisma.message.updateMany({ where: { memberId: member.memberId, readStatus: 0 }, data: { readStatus: 1 } });
    }

    return ok(null);
  });
}
