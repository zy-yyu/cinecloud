import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

/** POST /api/auth/reset —— 用验证码重置密码 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const body = await readJson<{ phone?: string; code?: string; password?: string }>(req);
    const phone = String(body.phone ?? "").trim();
    const code = String(body.code ?? "").trim();
    const password = String(body.password ?? "");

    if (!/^1\d{10}$/.test(phone)) throw badRequest("请输入 11 位手机号");
    if (!/^\d{6}$/.test(code)) throw badRequest("验证码是 6 位数字");
    if (password.length < 8) throw badRequest("新密码至少 8 位");

    const record = await prisma.sysVerifyCode.findFirst({
      where: { phone, code, used: 0, expireTime: { gt: new Date() } },
      orderBy: { id: "desc" },
    });
    if (!record) throw badRequest("验证码不正确或已过期");

    const user = await prisma.sysUser.findFirst({ where: { phone, status: 1 } });
    if (!user) throw badRequest("该手机号还没有注册");

    await prisma.$transaction(async (tx) => {
      await tx.sysUser.update({ where: { userId: user.userId }, data: { password: bcrypt.hashSync(password, 10) } });
      await tx.sysVerifyCode.update({ where: { id: record.id }, data: { used: 1 } });
      await tx.sysOperationLog.create({
        data: { userId: user.userId, userName: user.realName ?? user.username, module: "auth", action: "重置密码", ip: "", result: 1 },
      });
    });

    return ok(null);
  });
}
