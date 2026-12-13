import { NextRequest } from "next/server";
import { revokeToken } from "@/lib/api/auth";
import { withApi, ok } from "@/lib/api/result";

/** POST /api/auth/logout —— 令牌即刻失效 */
export async function POST(req: NextRequest) {
  return withApi(async () => {
    await revokeToken(req.headers.get("X-Token"));
    return ok(null);
  });
}
