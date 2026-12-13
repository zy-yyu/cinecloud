import { ConsoleNotFoundBody } from "../not-found-body";

/**
 * proxy 判定「资源不存在」时取回这个页面，并以 404 状态返回。
 *
 * 单独一个路由是必要的：页面里调用 notFound() 时响应头已经发出去了，改不了状态码。
 */
export default async function ConsoleMissingPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const { kind } = await searchParams;

  if (kind === "instance") {
    return (
      <ConsoleNotFoundBody
        title="这条申请不存在"
        description="可能是记录已被清理，或链接不完整。可以回到「我的申请」看看仍然有效的记录。"
      />
    );
  }

  return <ConsoleNotFoundBody />;
}
