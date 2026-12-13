import { Suspense } from "react";
import Client from "./client";

export const metadata = { title: "我的券包" };

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted">加载中…</div>}>
      <Client />
    </Suspense>
  );
}
