"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  isFieldVisible,
  validateValues,
  type FormField,
  type FormSchema,
  type FormValues,
} from "@/lib/form/schema";
import { FileUpload } from "@/components/upload/file-upload";
import { acceptAttribute, acceptLabel } from "@/lib/form/accept";
import { MultiFileUpload } from "@/components/upload/multi-file-upload";

export type SubmitResult = {
  ok: boolean;
  errors?: Record<string, string>;
  data?: unknown;
};

const inputClass =
  "w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10";

export type UserOption = { id: string; name: string; department: string | null };

export function FormRenderer({
  schema,
  action,
  preview = false,
  successHref,
  userOptions,
  dictionaryOptions,
}: {
  schema: FormSchema;
  action: (values: FormValues) => Promise<SubmitResult>;
  preview?: boolean;
  successHref?: string;
  /** 人员选择字段的候选范围（服务端按租户与数据范围给出） */
  userOptions?: UserOption[];
  /** 数据字典选项：key 是字典 code */
  dictionaryOptions?: Record<string, { label: string; value: string }[]>;
}) {
  const router = useRouter();

  /** 选项优先取数据字典，否则用字段自带的 options */
  const optionsOf = (field: FormField) =>
    field.dictionaryCode ? (dictionaryOptions?.[field.dictionaryCode] ?? []) : (field.options ?? []);
  const initialValues = useMemo(() => {
    const values: FormValues = {};
    for (const field of schema.fields) {
      if (field.defaultValue !== undefined) values[field.id] = field.defaultValue;
    }
    return values;
  }, [schema]);

  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  function update(id: string, value: unknown) {
    setValues((previous) => ({ ...previous, [id]: value }));
    setErrors((previous) => {
      if (!previous[id]) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
    setResult(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = validateValues(schema, values);
    if (!local.ok) {
      setErrors(local.errors);
      setResult(null);
      return;
    }

    setPending(true);
    try {
      const remote = await action(values);
      if (remote.ok && successHref) {
        router.push(successHref);
        return;
      }
      setResult(remote);
      setErrors(remote.ok ? {} : (remote.errors ?? {}));
    } finally {
      setPending(false);
    }
  }

  function renderField(field: FormField) {
    const common = {
      id: field.id,
      name: field.id,
      placeholder: field.placeholder,
      className: inputClass,
    };

    switch (field.type) {
      case "file": {
        const acceptAttr = acceptAttribute(field.accept);
        const hint = acceptLabel(field.accept);

        return (
          <div className="space-y-1">
            {field.multiple ? (
              <MultiFileUpload
                value={Array.isArray(values[field.id]) ? (values[field.id] as unknown[]).map(String) : []}
                onChange={(next) => update(field.id, next)}
                accept={acceptAttr}
              />
            ) : (
              <FileUpload
                value={typeof values[field.id] === "string" && values[field.id] ? String(values[field.id]) : null}
                onChange={(id) => update(field.id, id ?? "")}
                accept={acceptAttr}
              />
            )}
            {hint ? <p className="text-xs text-muted">仅支持：{hint}</p> : null}
          </div>
        );
      }
      case "textarea":
        return (
          <textarea
            {...common}
            rows={field.rows ?? 3}
            value={String(values[field.id] ?? "")}
            onChange={(event) => update(field.id, event.target.value)}
          />
        );
      case "select":
        return (
          <select
            {...common}
            value={String(values[field.id] ?? "")}
            onChange={(event) => update(field.id, event.target.value)}
          >
            <option value="">请选择</option>
            {optionsOf(field).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        );
      case "radio":
        return (
          <div className="flex flex-wrap gap-4 pt-1">
            {optionsOf(field).map((option) => (
              <label key={option.value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={field.id}
                  value={option.value}
                  checked={values[field.id] === option.value}
                  onChange={() => update(field.id, option.value)}
                  className="size-4 accent-[color:var(--brand)]"
                />
                {option.label}
              </label>
            ))}
          </div>
        );
      case "checkbox": {
        const current = Array.isArray(values[field.id]) ? (values[field.id] as string[]) : [];
        return (
          <div className="flex flex-wrap gap-4 pt-1">
            {optionsOf(field).map((option) => (
              <label key={option.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name={field.id}
                  value={option.value}
                  checked={current.includes(option.value)}
                  onChange={(event) => {
                    const next = event.target.checked
                      ? [...current, option.value]
                      : current.filter((item) => item !== option.value);
                    update(field.id, next);
                  }}
                  className="size-4 accent-[color:var(--brand)]"
                />
                {option.label}
              </label>
            ))}
          </div>
        );
      }
      case "switch":
        return (
          <label htmlFor={field.id} className="flex items-center gap-3 pt-1 text-sm">
            <input
              id={field.id}
              name={field.id}
              type="checkbox"
              checked={values[field.id] === true}
              onChange={(event) => update(field.id, event.target.checked)}
              className="size-4 accent-[color:var(--brand)]"
            />
            是
          </label>
        );
      case "number":
        return (
          <input
            {...common}
            type="number"
            value={values[field.id] === undefined ? "" : String(values[field.id])}
            onChange={(event) => update(field.id, event.target.value)}
          />
        );
      case "date":
        return (
          <input
            {...common}
            type="date"
            value={String(values[field.id] ?? "")}
            onChange={(event) => update(field.id, event.target.value)}
          />
        );
      case "user": {
        const options = userOptions ?? [];
        return (
          <select
            {...common}
            value={String(values[field.id] ?? "")}
            onChange={(event) => update(field.id, event.target.value)}
          >
            <option value="">请选择</option>
            {options.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}（{user.department ?? "未分配部门"}）
              </option>
            ))}
          </select>
        );
      }
      case "money": {
        const currency = field.currency ?? "元";
        return (
          <div className="flex items-center gap-2">
            <input
              {...common}
              type="number"
              // 用 any 而不是 0.01：浏览器会对超精度输入直接判 invalid，
              // 把「四舍五入」的责任留给校验层，用户输入 1234.567 不该点不动提交
              step="any"
              min="0"
              value={values[field.id] === undefined ? "" : String(values[field.id])}
              onChange={(event) => update(field.id, event.target.value)}
            />
            <span className="shrink-0 text-xs text-muted">{currency}</span>
          </div>
        );
      }
      case "dateRange": {
        const draft = (values[field.id] ?? {}) as { start?: string; end?: string };
        return (
          <div className="flex items-center gap-2">
            <input
              {...common}
              type="date"
              aria-label={`${field.label}开始日期`}
              value={draft.start ?? ""}
              onChange={(event) =>
                update(field.id, { start: event.target.value, end: draft.end ?? "" })
              }
            />
            <span className="shrink-0 text-xs text-muted">至</span>
            <input
              {...common}
              type="date"
              aria-label={`${field.label}结束日期`}
              value={draft.end ?? ""}
              onChange={(event) =>
                update(field.id, { start: draft.start ?? "", end: event.target.value })
              }
            />
          </div>
        );
      }
      case "email":
        return (
          <input
            {...common}
            type="email"
            value={String(values[field.id] ?? "")}
            onChange={(event) => update(field.id, event.target.value)}
          />
        );
      default:
        return (
          <input
            {...common}
            type="text"
            value={String(values[field.id] ?? "")}
            onChange={(event) => update(field.id, event.target.value)}
          />
        );
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-line bg-background">
      <div className="border-b border-line px-6 py-5">
        <h2 className="text-base font-semibold">{schema.title}</h2>
        {schema.description ? (
          <p className="mt-1 text-sm text-muted">{schema.description}</p>
        ) : null}
      </div>

      <div className="grid gap-5 px-6 py-6 sm:grid-cols-2">
        {schema.fields.map((field) => {
          if (!isFieldVisible(field, values)) return null;

          if (field.type === "divider") {
            return (
              <div key={field.id} className="sm:col-span-2 border-t border-line pt-4">
                <p className="text-xs font-medium text-muted">{field.label}</p>
              </div>
            );
          }

          const span = field.width === "half" ? "" : "sm:col-span-2";
          const error = errors[field.id];

          return (
            <div key={field.id} className={span}>
              <label htmlFor={field.id} className="mb-1.5 block text-sm font-medium">
                {field.label}
                {field.required ? <span className="ml-1 text-red-500">*</span> : null}
              </label>
              {renderField(field)}
              {field.help && !error ? (
                <p className="mt-1 text-xs text-muted">{field.help}</p>
              ) : null}
              {error ? <p className="mt-1 text-xs text-red-500">{error}</p> : null}
            </div>
          );
        })}
      </div>

      {preview ? (
        <div className="border-t border-line px-6 py-4">
          <p className="text-xs text-muted">预览模式：不实际提交，可切换开关观察字段联动。</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-4">
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "校验中…" : (schema.submitLabel ?? "提交")}
          </button>
          <p className="text-xs text-muted">提交后由服务端按同一份 Schema 复核，前端校验不可绕过。</p>
        </div>
      )}

      {result?.ok ? (
        <div className="border-t border-line px-6 py-5">
          <p className="text-sm font-medium text-emerald-600">校验通过，服务端返回的规范化数据：</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-surface p-4 text-xs leading-6 text-muted">
            {JSON.stringify(result.data, null, 2)}
          </pre>
        </div>
      ) : null}
    </form>
  );
}
