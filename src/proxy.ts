import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { validateSessionToken } from "@/lib/auth/session";
import { consoleResourceExists } from "@/lib/route/existence";

/**
 * 请求进入渲染之前的统一入口。
 *
 * 两件事：
 * 1. 会话校验。放在这里而不是控制台外壳里：外壳在 Suspense 中流式输出，
 *    等它发现会话无效时响应头已经发出，redirect 发不出去，只能渲染一个「已失效」的界面。
 * 2. 资源存在性检查。页面里的 notFound() 同样改不了状态码（PPR 已经开流），
 *    所以在这里提前判断，改写到一个 404 页面并带上正确的状态码。
 *
 * proxy 跑在 Node.js 运行时，可以直接查库；代价是每个控制台请求多一次查询。
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isConsole = pathname.startsWith("/console");
  const isLogin = pathname === "/login";

  if (isConsole || isLogin) {
    const session = token ? await validateSessionToken(token) : null;

    if (isConsole && !session) {
      const response = NextResponse.redirect(new URL("/login", request.url));
      // 无效会话必须当场清掉 cookie，否则代理会把 /login 又转回 /console，形成死循环
      if (token) response.cookies.delete(SESSION_COOKIE);
      response.headers.set("x-request-id", requestId);
      return response;
    }

    if (isLogin && session) {
      const response = NextResponse.redirect(new URL("/console", request.url));
      response.headers.set("x-request-id", requestId);
      return response;
    }

    if (isLogin && token && !session) {
      // 带着过期 cookie 打开登录页：清掉，避免登录后又被代理弹回来
      const response = NextResponse.next({ request: { headers: withRequestId(request, requestId) } });
      response.cookies.delete(SESSION_COOKIE);
      response.headers.set("x-request-id", requestId);
      return response;
    }

    // 只对 GET 页面做存在性检查：动作请求（POST）不该被改写
    if (isConsole && session && request.method === "GET" && !pathname.startsWith("/console/missing")) {
      const exists = await consoleResourceExists(pathname, session.tenantId);
      if (exists === false) {
        // 不能用 rewrite：改写的状态码会被被改写页面的渲染结果覆盖（仍然是 200）。
        // 这里取回 404 页面的 HTML，原样返回但状态码为 404。
        try {
          const kind = pathname.startsWith("/console/workflow") ? "instance" : "";
          const target = new URL("/console/missing", request.url);
          if (kind) target.searchParams.set("kind", kind);
          const rendered = await fetch(target, {
            headers: { cookie: request.headers.get("cookie") ?? "" },
            cache: "no-store",
          });
          const html = await rendered.text();
          return new NextResponse(html, {
            status: 404,
            headers: { "content-type": "text/html; charset=utf-8", "x-request-id": requestId },
          });
        } catch {
          // 取页面失败也不能把错误吞掉：至少给一个状态码正确的简单提示
          return new NextResponse("404 找不到这个页面", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8", "x-request-id": requestId },
          });
        }
      }
    }
  }

  const response = NextResponse.next({ request: { headers: withRequestId(request, requestId) } });
  response.headers.set("x-request-id", requestId);
  return response;
}

function withRequestId(request: NextRequest, requestId: string) {
  const headers = new Headers(request.headers);
  headers.set("x-request-id", requestId);
  return headers;
}

export const config = {
  // 排除静态资源，避免给每个文件请求都加头
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|css|js)$).*)"],
};
