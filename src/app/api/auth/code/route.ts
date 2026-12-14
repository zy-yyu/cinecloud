import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { withApi, ok, badRequest } from "@/lib/api/result";
import { readJson } from "@/lib/api/http";

const TTL_MS = 5 * 60 * 1000;

/** 演示开关：默认开启（响应里带验证码）；DEMO_RETURN_CODE=0/false/off 时关闭 */
function demoCodeVisible(value: string | undefined): boolean {
  return !["0", "false", "off", "no"].includes(String(value ?? "1").trim().toLowerCase());
}

/** POST /api/auth/code —— 发送重置密码验证码（演示环境直接返回，正式环境接短信） */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    const body = await readJson<{ phone?: string }>(req);
    const phone = String(body.phone ?? "").trim();
    if (!/^1\d{10}$/.test(phone)) throw badRequest("请输入 11 位手机号");

    const user = await prisma.sysUser.findFirst({ where: { phone, status: 1 } });
    if (!user) throw badRequest("该手机号还没有注册");

    // 1 分钟内重复获取直接拒绝，避免刷接口
    const recent = await prisma.sysVerifyCode.findFirst({
      where: { phone, createTime: { gt: new Date(Date.now() - 60_000) } },
    });
    if (recent) throw badRequest("验证码已发送，请 1 分钟后再试");

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await prisma.sysVerifyCode.create({
      data: { phone, code, expireTime: new Date(Date.now() + TTL_MS) },
    });

    if (demoCodeVisible(process.env.DEMO_RETURN_CODE)) {
      return ok({ code, expiresIn: TTL_MS / 1000, note: "演示环境直接返回验证码，正式环境接短信通道" });
    }
    return ok({ expiresIn: TTL_MS / 1000, note: "验证码已发送，请查收短信（演示环境可关闭 DEMO_RETURN_CODE 开关排查）" });
  });
}
