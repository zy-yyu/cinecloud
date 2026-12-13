"use client";

import { useState, useTransition } from "react";
import { NOTIFICATION_TYPE_LABEL, type NotificationTypeKey } from "@/lib/notification/types";
import { saveNotificationPreferencesAction } from "./actions";

type Choice = { type: NotificationTypeKey; inApp: boolean; email: boolean };

export function NotificationPreferenceForm({ initial }: { initial: Choice[] }) {
  const [choices, setChoices] = useState<Choice[]>(initial);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(type: NotificationTypeKey, channel: "inApp" | "email") {
    setChoices((prev) =>
      prev.map((item) => (item.type === type ? { ...item, [channel]: !item[channel] } : item)),
    );
    setMessage(null);
  }

  function save() {
    startTransition(async () => {
      const result = await saveNotificationPreferencesAction(choices);
      setMessage(
        result.ok ? { type: "ok", text: "已保存" } : { type: "error", text: result.error },
      );
    });
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="overflow-hidden rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">通知类型</th>
              <th className="px-4 py-2 font-medium">站内信</th>
              <th className="px-4 py-2 font-medium">邮件</th>
            </tr>
          </thead>
          <tbody>
            {choices.map((choice) => (
              <tr key={choice.type} className="border-t border-line">
                <td className="px-4 py-3">{NOTIFICATION_TYPE_LABEL[choice.type]}</td>
                <td className="px-4 py-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={choice.inApp}
                      onChange={() => toggle(choice.type, "inApp")}
                      className="size-4 accent-[var(--brand)]"
                    />
                    {choice.inApp ? "开启" : "关闭"}
                  </label>
                </td>
                <td className="px-4 py-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={choice.email}
                      onChange={() => toggle(choice.type, "email")}
                      className="size-4 accent-[var(--brand)]"
                    />
                    {choice.email ? "开启" : "关闭"}
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs leading-6 text-muted">
        关闭「站内信」后，这类通知对你完全静默（也不再发邮件）；只想不收邮件，关掉「邮件」即可。
        通知记录本身仍会保留在流程与审批日志里。
      </p>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "保存中…" : "保存设置"}
        </button>
        {message ? (
          <span className={message.type === "ok" ? "text-xs text-emerald-600" : "text-xs text-red-600"}>
            {message.text}
          </span>
        ) : null}
      </div>
    </div>
  );
}
