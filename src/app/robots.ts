import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // 控制台与接口不该被搜索引擎收录
        disallow: ["/console", "/api", "/login"],
      },
    ],
  };
}
