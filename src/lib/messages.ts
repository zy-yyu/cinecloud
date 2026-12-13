import { prisma } from "@/lib/db";

/** 站内信：退票结果、充值到账等需要观众知道的结果 */
export async function notify(memberId: number, msgType: 1 | 2 | 3 | 4, title: string, content: string) {
  await prisma.message.create({ data: { memberId, msgType, title, content, readStatus: 0 } });
}
