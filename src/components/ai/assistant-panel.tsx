"use client";

import { useState, useTransition } from "react";
import { askAction } from "@/app/console/assistant/actions";
import type { AnswerResult } from "@/lib/ai/answer";

type Entry = { question: string; result: AnswerResult };

const SUGGESTIONS = ["办在读证明要多久？", "请假三天以上找谁批？", "教室需要提前多久预约？"];

export function AssistantPanel() {
  const [question, setQuestion] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function ask(text: string) {
    const value = text.trim();
    if (!value) return;
    setError("");
    startTransition(async () => {
      const response = await askAction(value);
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setEntries((previous) => [{ question: value, result: response.data }, ...previous]);
      setQuestion("");
    });
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-line bg-background p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") ask(question);
            }}
            aria-label="提问"
            placeholder="例如：办在读证明要多久？"
            className="flex-1 rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
          <button
            type="button"
            disabled={pending}
            onClick={() => ask(question)}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "检索中…" : "提问"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => ask(item)}
              className="rounded-full border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-brand/40 hover:text-brand"
            >
              {item}
            </button>
          ))}
        </div>

        {error ? <p className="mt-3 text-xs text-red-500">{error}</p> : null}
      </div>

      {entries.map((entry, index) => (
        <article key={`${entry.question}-${index}`} className="rounded-xl border border-line bg-background p-5">
          <p className="text-sm font-medium">{entry.question}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{entry.result.answer}</p>

          {entry.result.citations.length > 0 ? (
            <div className="mt-4 space-y-2 border-t border-line pt-4">
              <p className="text-xs text-muted">
                依据 {entry.result.citations.length} 段 · 检索模式{" "}
                {entry.result.mode === "llm" ? "模型生成" : "抽取式"}
              </p>
              {entry.result.citations.map((citation, citationIndex) => (
                <div key={`${citation.documentTitle}-${citationIndex}`} className="rounded-lg bg-surface px-3 py-2">
                  <p className="text-xs font-medium">
                    {citation.documentTitle}
                    <span className="ml-2 font-mono text-[10px] text-muted">匹配度 {citation.score}</span>
                  </p>
                  <p className="mt-1 text-xs leading-6 text-muted">{citation.snippet}</p>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}
