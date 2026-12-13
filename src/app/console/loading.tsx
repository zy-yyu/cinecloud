import { ListSkeleton } from "@/components/console/ui";

/** 控制台路由切换时的统一加载态 */
export default function ConsoleLoading() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-surface" />
      <ListSkeleton rows={6} />
    </div>
  );
}
