import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";

/**
 * 健康检查：供运维探针与部署脚本调用。
 * 数据库不可达时返回 503，便于监控告警。
 * 注：项目启用了 Cache Components，路由因访问数据库而自动为动态，无需 dynamic 段配置。
 *
 * 响应里带 requestId：排查线上问题时，用户截图里的编号能直接对上日志。
 */
export async function GET() {
  const startedAt = Date.now();
  const requestId = (await headers()).get("x-request-id") ?? null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "up",
      version: process.env.npm_package_version ?? "0.2.0",
      commit: process.env.APP_COMMIT?.slice(0, 7) ?? null,
      uptimeSeconds: Math.round(process.uptime()),
      latencyMs: Date.now() - startedAt,
      requestId,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        database: "down",
        requestId,
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
