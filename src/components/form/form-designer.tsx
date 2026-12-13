"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormRenderer } from "@/components/form/form-renderer";
import { saveFormAction } from "@/app/console/form/actions";
import {
  FIELD_TYPES,
  type FieldType,
  type FormField,
  type FormSchema,
} from "@/lib/form/schema";

const TYPE_LABELS: Record<FieldType, string> = {
  text: "单行文本",
  textarea: "多行文本",
  number: "数字",
  email: "邮箱",
  phone: "手机号",
  date: "日期",
  select: "下拉选择",
  radio: "单选",
  checkbox: "多选",
  switch: "开关",
  money: "金额",
  dateRange: "日期区间",
  user: "人员选择",
  file: "附件",
  divider: "分隔线",
};

const OPTION_TYPES: FieldType[] = ["select", "radio", "checkbox"];
const TEXTUAL_TYPES: FieldType[] = ["text", "textarea", "email", "phone"];

const inputClass =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-brand focus:ring-4 focus:ring-brand/10";

export type DesignerInitial = {
  code: string;
  name: string;
  description: string;
  fields: FormField[];
};

function makeField(type: FieldType, index: number): FormField {
  const field: FormField = {
    id: `${type}_${index}`,
    type,
    label: TYPE_LABELS[type],
    width:
      type === "textarea" ||
      type === "divider" ||
      type === "file" ||
      type === "dateRange" ||
      type === "user"
        ? "full"
        : "half",
  };
  if (type === "money") {
    field.currency = "元";
    field.precision = 2;
  }
  if (OPTION_TYPES.includes(type)) {
    field.options = [
      { label: "选项一", value: "option1" },
      { label: "选项二", value: "option2" },
    ];
  }
  if (type === "divider") {
    field.label = "分组标题";
  }
  return field;
}

export function FormDesigner({ initial }: { initial?: DesignerInitial }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [code, setCode] = useState(initial?.code ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [fields, setFields] = useState<FormField[]>(initial?.fields ?? []);
  const [selected, setSelected] = useState<number | null>(initial?.fields.length ? 0 : null);
  const [error, setError] = useState("");

  const isEditing = Boolean(initial);

  const schema = useMemo<FormSchema>(
    () => ({
      title: name.trim() || "未命名表单",
      description: description.trim() || undefined,
      submitLabel: "提交",
      fields,
    }),
    [name, description, fields],
  );

  function patchField(index: number, patch: Partial<FormField>) {
    setFields((previous) =>
      previous.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    );
  }

  function addField(type: FieldType) {
    const field = makeField(type, fields.length + 1);
    setFields((previous) => [...previous, field]);
    setSelected(fields.length);
  }

  function removeField(index: number) {
    setFields((previous) => previous.filter((_, i) => i !== index));
    setSelected((current) => {
      if (current === null) return null;
      if (current === index) return null;
      return current > index ? current - 1 : current;
    });
  }

  function moveField(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setFields((previous) => {
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setSelected(target);
  }

  function save() {
    setError("");
    startTransition(async () => {
      const result = await saveFormAction({
        code,
        name,
        description,
        schema,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/console/form/${code.trim().toLowerCase()}`);
      router.refresh();
    });
  }

  const current = selected !== null ? fields[selected] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {isEditing ? "编辑表单" : "新建表单"}
          </h1>
          <p className="mt-1 text-sm text-muted">
            左侧配置字段，右侧实时预览。保存后立即生效，无需发版。
          </p>
        </div>
        <div className="flex items-center gap-3">
          {error ? <span className="text-xs text-red-500">{error}</span> : null}
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "保存中…" : "保存表单"}
          </button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-background p-4">
            <h2 className="text-sm font-semibold">基本信息</h2>
            <div className="mt-3 space-y-3">
              <label className="block text-xs text-muted">
                表单名称
                <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} />
              </label>
              <label className="block text-xs text-muted">
                表单编码
                <input
                  value={code}
                  readOnly={isEditing}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="certificate"
                  className={`${inputClass} mt-1 font-mono ${isEditing ? "bg-surface text-muted" : ""}`}
                />
              </label>
              <label className="block text-xs text-muted">
                说明
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-line bg-background p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">字段（{fields.length}）</h2>
            </div>
            <div className="mt-3 space-y-1.5">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm ${
                    selected === index ? "border-brand bg-brand-soft/40" : "border-line"
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`field-item-${index}`}
                    onClick={() => setSelected(index)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate">{field.label}</span>
                    <span className="block font-mono text-[10px] text-muted">{TYPE_LABELS[field.type]}</span>
                  </button>
                  <button type="button" onClick={() => moveField(index, -1)} className="px-1 text-xs text-muted hover:text-foreground">↑</button>
                  <button type="button" onClick={() => moveField(index, 1)} className="px-1 text-xs text-muted hover:text-foreground">↓</button>
                  <button type="button" onClick={() => removeField(index)} className="px-1 text-xs text-red-400 hover:text-red-600">✕</button>
                </div>
              ))}
              {fields.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-xs text-muted">
                  还没有字段，从下面添加一个。
                </p>
              ) : null}
            </div>

            <div className="mt-3 border-t border-line pt-3">
              <p className="mb-2 text-xs text-muted">添加字段</p>
              <div className="flex flex-wrap gap-1.5">
                {FIELD_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    data-testid={`add-field-${type}`}
                    onClick={() => addField(type)}
                    className="rounded-full border border-line px-2.5 py-1 text-xs text-muted transition-colors hover:border-brand/50 hover:text-brand"
                  >
                    {TYPE_LABELS[type]}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {current ? (
            <section className="rounded-xl border border-line bg-background p-4">
              <h2 className="text-sm font-semibold">字段属性</h2>
              <div className="mt-3 space-y-3">
                <label className="block text-xs text-muted">
                  标签
                  <input
                    value={current.label}
                    onChange={(e) => patchField(selected as number, { label: e.target.value })}
                    className={`${inputClass} mt-1`}
                  />
                </label>

                <label className="block text-xs text-muted">
                  类型
                  <select
                    value={current.type}
                    onChange={(e) => patchField(selected as number, { type: e.target.value as FieldType })}
                    className={`${inputClass} mt-1`}
                  >
                    {FIELD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs text-muted">
                  占位提示
                  <input
                    value={current.placeholder ?? ""}
                    onChange={(e) => patchField(selected as number, { placeholder: e.target.value || undefined })}
                    className={`${inputClass} mt-1`}
                  />
                </label>

                <label className="block text-xs text-muted">
                  帮助说明
                  <input
                    value={current.help ?? ""}
                    onChange={(e) => patchField(selected as number, { help: e.target.value || undefined })}
                    className={`${inputClass} mt-1`}
                  />
                </label>

                <div className="flex flex-wrap gap-4 text-xs text-muted">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={current.required ?? false}
                      onChange={(e) => patchField(selected as number, { required: e.target.checked })}
                      className="size-4 accent-[color:var(--brand)]"
                    />
                    必填
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={current.width !== "full"}
                      onChange={(e) => patchField(selected as number, { width: e.target.checked ? "half" : "full" })}
                      className="size-4 accent-[color:var(--brand)]"
                    />
                    半宽
                  </label>
                  {current.type === "file" ? (
                    <>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={current.multiple ?? false}
                          onChange={(e) => patchField(selected as number, { multiple: e.target.checked })}
                          className="size-4 accent-[color:var(--brand)]"
                        />
                        允许多个附件
                      </label>
                      <div className="col-span-full">
                        <p className="text-xs text-muted">允许的附件类型（不选则不限）</p>
                        <div className="mt-1 flex flex-wrap gap-3">
                          {(["image", "pdf", "office", "archive"] as const).map((kind) => {
                            const checked = (current.accept ?? []).includes(kind);
                            return (
                              <label key={kind} className="flex items-center gap-1.5 text-xs text-muted">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const next = new Set(current.accept ?? []);
                                    if (e.target.checked) next.add(kind);
                                    else next.delete(kind);
                                    patchField(selected as number, {
                                      accept: next.size > 0 ? [...next] : undefined,
                                    });
                                  }}
                                  className="size-4 accent-[color:var(--brand)]"
                                />
                                {({ image: "图片", pdf: "PDF", office: "Office", archive: "压缩包" } as const)[kind]}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : null}
                </div>

                {OPTION_TYPES.includes(current.type) ? (
                  <label className="block text-xs text-muted">
                    数据字典编码（可选）
                    <input
                      value={current.dictionaryCode ?? ""}
                      onChange={(e) =>
                        patchField(selected as number, {
                          dictionaryCode: e.target.value.trim() || undefined,
                        })
                      }
                      placeholder="留空则用下面的固定选项"
                      className={`${inputClass} mt-1 font-mono`}
                    />
                    <span className="mt-1 block">
                      填了字典编码后，选项从「系统管理 → 数据字典」读取，下面填的内容会被忽略。
                    </span>
                  </label>
                ) : null}

                {OPTION_TYPES.includes(current.type) && !current.dictionaryCode ? (
                  <label className="block text-xs text-muted">
                    选项（每行一个，格式：显示名|值）
                    <textarea
                      rows={4}
                      value={(current.options ?? []).map((o) => `${o.label}|${o.value}`).join("\n")}
                      onChange={(e) =>
                        patchField(selected as number, {
                          options: e.target.value
                            .split("\n")
                            .map((line) => line.trim())
                            .filter(Boolean)
                            .map((line) => {
                              const [label, value] = line.split("|");
                              return { label: label.trim(), value: (value ?? label).trim() };
                            }),
                        })
                      }
                      className={`${inputClass} mt-1 font-mono`}
                    />
                  </label>
                ) : null}

                {current.type === "number" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs text-muted">
                      最小值
                      <input
                        type="number"
                        value={current.rules?.min ?? ""}
                        onChange={(e) =>
                          patchField(selected as number, {
                            rules: { ...current.rules, min: e.target.value === "" ? undefined : Number(e.target.value) },
                          })
                        }
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                    <label className="block text-xs text-muted">
                      最大值
                      <input
                        type="number"
                        value={current.rules?.max ?? ""}
                        onChange={(e) =>
                          patchField(selected as number, {
                            rules: { ...current.rules, max: e.target.value === "" ? undefined : Number(e.target.value) },
                          })
                        }
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                  </div>
                ) : null}

                {TEXTUAL_TYPES.includes(current.type) ? (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs text-muted">
                      最少字数
                      <input
                        type="number"
                        value={current.rules?.minLength ?? ""}
                        onChange={(e) =>
                          patchField(selected as number, {
                            rules: {
                              ...current.rules,
                              minLength: e.target.value === "" ? undefined : Number(e.target.value),
                            },
                          })
                        }
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                    <label className="block text-xs text-muted">
                      最多字数
                      <input
                        type="number"
                        value={current.rules?.maxLength ?? ""}
                        onChange={(e) =>
                          patchField(selected as number, {
                            rules: {
                              ...current.rules,
                              maxLength: e.target.value === "" ? undefined : Number(e.target.value),
                            },
                          })
                        }
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                  </div>
                ) : null}

                <div className="rounded-lg border border-dashed border-line p-3">
                  <p className="text-xs text-muted">联动显示（可选）</p>
                  <div className="mt-2 grid gap-2">
                    <select
                      value={current.visibleWhen?.field ?? ""}
                      onChange={(e) =>
                        patchField(selected as number, {
                          visibleWhen: e.target.value
                            ? { field: e.target.value, operator: "equals", equals: true }
                            : undefined,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">不联动</option>
                      {fields
                        .filter((field) => field.id !== current.id)
                        .map((field) => (
                          <option key={field.id} value={field.id}>
                            {field.label}
                          </option>
                        ))}
                    </select>

                    {current.visibleWhen ? (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={current.visibleWhen.operator ?? "equals"}
                          onChange={(e) =>
                            patchField(selected as number, {
                              visibleWhen: {
                                ...current.visibleWhen!,
                                operator: e.target.value as "equals" | "notEquals" | "in" | "empty",
                              },
                            })
                          }
                          className={inputClass}
                        >
                          <option value="equals">等于</option>
                          <option value="notEquals">不等于</option>
                          <option value="in">属于其中之一</option>
                          <option value="empty">为空</option>
                        </select>

                        {(current.visibleWhen.operator ?? "equals") === "empty" ? (
                          <span className="self-center text-xs text-muted">该字段留空时显示</span>
                        ) : (current.visibleWhen.operator ?? "equals") === "in" ? (
                          <input
                            value={(current.visibleWhen.values ?? []).map(String).join(",")}
                            placeholder="多个值用逗号分隔"
                            onChange={(e) =>
                              patchField(selected as number, {
                                visibleWhen: {
                                  ...current.visibleWhen!,
                                  values: e.target.value
                                    .split(",")
                                    .map((item) => item.trim())
                                    .filter(Boolean),
                                },
                              })
                            }
                            className={inputClass}
                          />
                        ) : (
                          <input
                            value={String(current.visibleWhen.equals ?? "")}
                            placeholder="比较的值"
                            onChange={(e) => {
                              const raw = e.target.value;
                              const equals = raw === "true" ? true : raw === "false" ? false : raw;
                              patchField(selected as number, {
                                visibleWhen: { ...current.visibleWhen!, equals },
                              });
                            }}
                            className={inputClass}
                          />
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <p className="mb-2 text-xs text-muted">实时预览</p>
          {fields.length > 0 ? (
            <FormRenderer schema={schema} action={async () => ({ ok: true, data: {} })} preview />
          ) : (
            <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">
              添加字段后这里会显示表单预览。
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
