import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { issueToken } from "@/lib/api/auth";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson, requireString } from "@/lib/api/http";

/** POST /api/auth/login —— 四个角色共用一套登录，userType 决定端 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const body = await readJson<{ account?: string; password?: string; userType?: number }>(req);
    const account = requireString(body.account, "账号");
    const password = requireString(body.password, "密码");

    const user = await prisma.sysUser.findFirst({
      where: { username: account, status: 1 },
      include: { roles: { include: { role: true } } },
    });
    if (!user || !bcrypt.compareSync(password, user.password)) {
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
