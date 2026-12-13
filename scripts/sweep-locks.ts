// 释放过期锁座（可挂到 Windows 计划任务 / cron，每分钟一次）
// 用法：pnpm exec tsx scripts/sweep-locks.ts
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const now = new Date();

  const released = await prisma.$executeRaw`
    UPDATE biz_screening_seat st
       SET sale_status = 0, order_id = NULL, version = version + 1
     WHERE st.sale_status = 1
       AND NOT EXISTS (SELECT 1 FROM biz_seat_lock l WHERE l.seat_id = st.id AND l.expire_time > ${now})`;

  await prisma.seatLock.deleteMany({ where: { expireTime: { lt: now } } });
  console.log(`释放 ${released} 个过期锁座`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
