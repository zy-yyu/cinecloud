import { prisma } from "@/lib/db";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/health —— 服务与数据库连通性 */
export async function GET() {
  return withApi(async () => {
    await prisma.$queryRaw`SELECT 1`;
    return ok({ status: "ok", time: new Date().toISOString() });
  });
}
