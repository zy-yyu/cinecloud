import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { issueToken } from "@/lib/api/auth";
import { withApi, ok, badRequest, ApiError } from "@/lib/api/result";
import { readJson, requireString } from "@/lib/api/http";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

/**
 * 登录失败限制落库统计：Next 的请求之间不共享模块内存，
 * 用操作日志计数既可靠，又多实例部署时同样生效。
 */
async function assertAllowed(account: string, ip: string) {
  const lastSuccess = await prisma.sysOperationLog.findFirst({
    where: { action: "登录", userName: account },
    orderBy: { createTime: "desc" },
  });
  const since = new Date(Math.max(Date.now() - WINDOW_MS, lastSuccess?.createTime?.getTime() ?? 0));

  const failures = await prisma.sysOperationLog.count({
    where: { action: "登录失败", userName: account, ip, createTime: { gt: since } },
  });
  if (failures < MAX_ATTEMPTS) return;

  throw new ApiError(429, `连续登录失败 ${MAX_ATTEMPTS} 次，请 10 分钟后再试`);
}

/** POST /api/auth/login —— 四个角色共用一套登录，userType 决定端 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const body = await readJson<{ account?: string; password?: string; userType?: number }>(req);
    const account = requireString(body.account, "账号");
    const password = requireString(body.password, "密码");

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
    await assertAllowed(account, ip);

    const user = await prisma.sysUser.findFirst({
      where: { username: account, status: 1 },
      include: { roles: { include: { role: true } } },
    });
    if (!user || !bcrypt.compareSync(password, user.password)) {
      await prisma.sysOperationLog.create({
        data: { userName: account, module: "auth", action: "登录失败", ip, result: 0 },
      });
      throw badRequest("账号或密码不正确");
    }
    if (body.userType && Number(body.userType) !== user.userType) {
      throw badRequest("该账号不能从这个入口登录");
    }

    const token = issueToken({ userId: user.userId, userType: user.userType as 1 | 2 | 3 | 9, cinemaId: user.cinemaId });

    await prisma.sysOperationLog.create({
      data: { userId: user.userId, userName: user.realName ?? user.username, module: "auth", action: "登录", ip: "", result: 1 },
    });

    return ok({
      token,
      userId: user.userId,
      userName: user.realName ?? user.username,
      phone: user.phone,
      userType: user.userType,
      cinemaId: user.cinemaId,
      roleName: user.roles[0]?.role.roleName ?? "",
    });
  });
}
