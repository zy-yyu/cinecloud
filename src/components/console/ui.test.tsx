import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EmptyState, ListSkeleton, PageHeader, pageHref } from "./ui";

describe("pageHref", () => {
  it("第一页不带 page 参数", () => {
    expect(pageHref({ basePath: "/console/system/users", target: 1 })).toBe("/console/system/users");
  });

  it("第二页起带 page 参数", () => {
    expect(pageHref({ basePath: "/console/system/users", target: 3 })).toBe("/console/system/users?page=3");
  });

  it("保留筛选参数并过滤空值", () => {
    expect(
      pageHref({
        basePath: "/console/system/users",
        target: 2,
        params: { q: "老师", status: "", page: "1" },
      }),
    ).toBe("/console/system/users?q=%E8%80%81%E5%B8%88&page=2");
  });
});

describe("EmptyState", () => {
  it("渲染标题与说明", () => {
    const html = renderToStaticMarkup(<EmptyState title="没有数据" description="换个条件试试" />);
    expect(html).toContain("没有数据");
    expect(html).toContain("换个条件试试");
  });
});

describe("PageHeader", () => {
  it("渲染标题与描述", () => {
    const html = renderToStaticMarkup(<PageHeader title="用户管理" description="共 4 个账号" />);
    expect(html).toContain("用户管理");
    expect(html).toContain("共 4 个账号");
  });
});

describe("ListSkeleton", () => {
  it("按行数渲染占位块", () => {
    const html = renderToStaticMarkup(<ListSkeleton rows={3} />);
    expect(html.match(/animate-pulse/g)?.length).toBe(3);
  });
});
