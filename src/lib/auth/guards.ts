import { getSession } from "@/lib/auth/session";

/**
 * 系统管理类动作的守卫。
 *
 * 之前部门、流程、事项、账号四个 actions 各写了一份一模一样的函数，
 * 文案也各写一遍——改一处就得改四处。
 */
export async function requireSystemAdmin() {
  const session = await getSession();
  if (!session) return { session: null, error: "登录已失效，请重新登录" as const };
  if (!session.permissions.includes("system")) {
    return { session: null, error: "没有系统管理权限" as const };
  }
  return { session, error: null };
}
