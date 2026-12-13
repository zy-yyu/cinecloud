"use client";

/**
 * 根级错误边界：layout 或根组件抛错时接管整页。
 * 这里不能依赖 globals.css 一定加载成功，所以样式写成内联。
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="zh-CN">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
          background: "#f6f7f9",
          color: "#111827",
        }}
      >
        <main style={{ maxWidth: 480, padding: "48px 24px", textAlign: "center" }}>
          <p style={{ margin: 0, color: "#dc2626", fontSize: 13, fontWeight: 600 }}>服务异常</p>
          <h1 style={{ margin: "12px 0 0", fontSize: 24, letterSpacing: "-0.02em" }}>
            页面没有正常加载
          </h1>
          <p style={{ margin: "12px 0 0", color: "#6b7280", fontSize: 14, lineHeight: 1.7 }}>
            可能是服务端临时异常或网络中断。可以重试一次；如果反复出现，请把下方编号发给管理员。
          </p>
          {error.digest ? (
            <p style={{ margin: "16px 0 0", fontFamily: "monospace", fontSize: 12, color: "#9ca3af" }}>
              错误编号：{error.digest}
            </p>
          ) : null}

          <div
            style={{
              marginTop: 24,
              display: "flex",
              gap: 12,
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                border: 0,
                borderRadius: 8,
                background: "#2563eb",
                color: "#fff",
                padding: "10px 18px",
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              重试
            </button>
            {/* 根级故障时客户端路由可能不可用，这里必须用原生链接整页跳转 */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                borderRadius: 8,
                border: "1px solid #e5e7eb",
                background: "#fff",
                color: "#374151",
                padding: "10px 18px",
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              回到首页
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
