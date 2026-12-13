import { prisma } from "@/lib/db";
import { withApi, ok } from "@/lib/api/result";

/** GET /api/cinemas —— 仅返回审核通过的影城 */
export async function GET() {
  return withApi(async () => {
    const list = await prisma.cinema.findMany({
      where: { auditStatus: 1, status: 1 },
      orderBy: { cinemaId: "asc" },
      select: { cinemaId: true, name: true, address: true, geoPoint: true },
    });
    return ok(list);
  });
}
