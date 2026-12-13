// 自检：把一个锁的过期时间改到过去，座位图接口应自动释放它
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const lock = await prisma.seatLock.findFirst({ orderBy: { id: "desc" } });
  if (!lock) {
    console.log("没有锁记录，先运行 concurrency 脚本");
    return;
  }

  await prisma.seatLock.update({ where: { id: lock.id }, data: { expireTime: new Date(Date.now() - 60_000) } });

  const res = await fetch(`http://127.0.0.1:3210/api/screenings/${lock.screeningId}/seats`);
  const json = (await res.json()) as { data: { seats: { id: number; saleStatus: number }[] } };
  const seat = json.data.seats.find((item) => item.id === lock.seatId);
  console.log(`座位 ${lock.seatId} 过期后状态：${seat?.saleStatus}`, seat?.saleStatus === 0 ? "已释放 ✓" : "未释放 ✗");

  const left = await prisma.seatLock.count({ where: { id: lock.id } });
  console.log("锁记录是否清理：", left === 0 ? "已清理 ✓" : "仍存在 ✗");
}

main()
  .catch((error) => console.error(error))
  .finally(() => prisma.$disconnect());
