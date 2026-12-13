import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireToken, revokeToken } from "@/lib/api/auth";
import { withApi, ok, badRequest, unauthorized } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/auth/password —— 修改密码（校验原密码，改完当前令牌失效） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const payload = await requireToken(req);
    const body = await readJson<{ oldPassword?: string; newPassword?: string }>(req);
    const oldPassword = String(body.oldPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (newPassword.length < 8) throw badRequest("新密码至少 8 位");
    if (newPassword === oldPassword) throw badRequest("新密码不能与原密码相同");

    const user = await prisma.sysUser.findUnique({ where: { userId: payload.userId } });
    if (!user) throw unauthorized();
    if (!bcrypt.compareSync(oldPassword, user.password)) throw badRequest("原密码不正确");

    await prisma.sysUser.update({ where: { userId: user.userId }, data: { password: bcrypt.hashSync(newPassword, 10) } });
    await prisma.sysOperationLog.create({
      data: { userId: user.userId, userName: user.realName ?? user.username, module: "auth", action: "修改密码", ip: "", result: 1 },
    });

    // 改完让当前令牌失效，强制重新登录
    await revokeToken(req.headers.get("X-Token"));

    return ok(null);
  });
}
