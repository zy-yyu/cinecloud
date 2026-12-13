import { Suspense } from "react";
import { ConsoleShell } from "./console-shell";

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen animate-pulse bg-surface">
      <div className="hidden w-60 border-r border-line bg-background lg:block" />
      <div className="flex-1 p-6">
        <div className="h-8 w-40 rounded bg-line" />
      </div>
    </div>
  );
}

export default function ConsoleLayout({ children }: LayoutProps<"/console">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ConsoleShell>{children}</ConsoleShell>
    </Suspense>
  );
}
