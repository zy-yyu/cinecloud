import type { Metadata } from "next";
import { __Model__Form } from "../__MOD__-form";

export const metadata: Metadata = {
  title: "新建__CN__",
};

export default function NewPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">新建__CN__</h1>
        <p className="mt-1 text-sm text-muted">填写后保存即可在列表中看到。</p>
      </div>
      <__Model__Form />
    </div>
  );
}
