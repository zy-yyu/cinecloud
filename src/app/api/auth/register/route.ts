import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { issueToken } from "@/lib/api/auth";
import { withApi, ok, badRequest, conflict } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

const PHONE = /^1\d{10}$/;

/** POST /api/auth/register —— 观众自助注册（手机号即账号） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const body = await readJson<{ phone?: string; password?: string; nickname?: string }>(req);
    const phone = String(body.phone ?? "").trim();
    const password = String(body.password ?? "");
    const nickname = String(body.nickname ?? "").trim() || `影迷${phone.slice(-4)}`;

    if (!PHONE.test(phone)) throw badRequest("请输入 11 位手机号");
    if (password.length < 8) throw badRequest("密码至少 8 位");

    const exists = await prisma.sysUser.findFirst({ where: { username: phone } });
    if (exists) throw conflict("该手机号已注册，请直接登录");

    const level = await prisma.memberLevel.findFirst({ orderBy: { levelId: "asc" } });
    const audienceRole = await prisma.sysRole.findFirst({ where: { roleCode: "AUDIENCE" } });
    const hash = bcrypt.hashSync(password, 10);

    const user = await prisma.$transaction(async (tx) => {
      const member = await tx.member.findFirst({ where: { phone } });
      if (!member) {
        await tx.member.create({
          data: { phone, nickname, levelId: level?.levelId ?? 1, points: 0, balance: 0, totalSpend: 0, status: 1 },
        });
      }

      const created = await tx.sysUser.create({
        data: { username: phone, password: hash, realName: nickname, phone, userType: 1, status: 1 },
      });
      if (audienceRole) {
        await tx.sysUserRole.create({ data: { userId: created.userId, roleId: audienceRole.roleId } });
      }
      await tx.sysOperationLog.create({
        data: { userId: created.userId, userName: nickname, module: "auth", action: "注册", ip: "", result: 1 },
      });
      return created;
    }).catch((err: unknown) => {
      // 并发注册由 sys_user.username / biz_member.phone 唯一约束兜底
      if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
        throw conflict("该手机号已注册，请直接登录");
      }
      throw err;
    });

    const token = issueToken({ userId: user.userId, userType: 1, cinemaId: null });
    return ok({
      token,
      userId: user.userId,
      userName: nickname,
      phone,
      userType: 1,
      cinemaId: null,
      roleName: audienceRole?.roleName ?? "观众",
    });
  });
}
