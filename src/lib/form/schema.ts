import { z } from "zod";

export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "email",
  "phone",
  "date",
  "select",
  "radio",
  "checkbox",
  "switch",
  "money",
  "dateRange",
  "user",
  "file",
  "divider",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

/** 多附件字段最多允许的附件数量 */
export const MAX_FILES = 9;

const optionSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
});

const rulesSchema = z
  .object({
    minLength: z.number().int().nonnegative().optional(),
    maxLength: z.number().int().positive().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    pattern: z.string().optional(),
    message: z.string().optional(),
  })
  .optional();

const fieldSchema = z.object({
  id: z.string().min(1),
  type: z.enum(FIELD_TYPES),
  label: z.string().min(1),
  placeholder: z.string().optional(),
  help: z.string().optional(),
  required: z.boolean().optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
  options: z.array(optionSchema).optional(),
  /** 选项来自数据字典：填了它就用字典选项，忽略 options */
  dictionaryCode: z.string().min(1).max(64).optional(),
  rules: rulesSchema,
  visibleWhen: z
    .object({
      field: z.string().min(1),
      /** 缺省按 equals 处理，兼容早期只写 equals 的表单 */
      operator: z.enum(["equals", "notEquals", "in", "empty"]).optional(),
      equals: z.union([z.string(), z.number(), z.boolean()]).optional(),
      values: z.array(z.union([z.string(), z.number(), z.boolean()])).optional(),
    })
    .optional(),
  width: z.enum(["full", "half"]).optional(),
  rows: z.number().int().positive().optional(),
  /** 仅 file 字段使用：允许上传多个附件 */
  multiple: z.boolean().optional(),
  /** 仅 file 字段使用：允许的附件类型分组 */
  accept: z.array(z.enum(["image", "pdf", "office", "archive"])).optional(),
  /** 仅 money 字段使用：币种符号与小数位 */
  currency: z.string().max(8).optional(),
  precision: z.number().int().min(0).max(4).optional(),
});

export const formSchemaSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  submitLabel: z.string().optional(),
  fields: z.array(fieldSchema).min(1),
});

export type FormField = z.infer<typeof fieldSchema>;
export type FormSchema = z.infer<typeof formSchemaSchema>;
export type FormValues = Record<string, unknown>;

export type ValidationResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; errors: Record<string, string> };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^1[3-9]\d{9}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * 字段是否应当显示：联动条件不满足就跳过渲染与校验。
 *
 * 支持四种判断：
 * - equals（缺省）：等于某值
 * - notEquals：不等于某值
 * - in：属于某几个值之一
 * - empty：该字段为空
 */
export function isFieldVisible(field: FormField, values: FormValues): boolean {
  const rule = field.visibleWhen;
  if (!rule) return true;

  const actual = values[rule.field];
  const text = String(actual ?? "");

  switch (rule.operator ?? "equals") {
    case "notEquals":
      return text !== String(rule.equals ?? "");
    case "in":
      return (rule.values ?? []).map(String).includes(text);
    case "empty":
      return isEmpty(actual);
    case "equals":
    default:
      return text === String(rule.equals ?? "");
  }
}

function requiredMessage(field: FormField) {
  return field.rules?.message ?? `请填写${field.label}`;
}

/**
 * 服务端与客户端共用的校验入口。
 * 只校验当前可见的字段，隐藏字段既不校验也不进入结果。
 */
export function validateValues(schema: FormSchema, raw: FormValues): ValidationResult {
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};

  for (const field of schema.fields) {
    if (field.type === "divider") continue;
    if (!isFieldVisible(field, raw)) continue;

    const value = raw[field.id];

    if (isEmpty(value)) {
      if (field.required) errors[field.id] = requiredMessage(field);
      continue;
    }

    if (field.type === "number") {
      const num = typeof value === "number" ? value : Number(value);
      if (Number.isNaN(num)) {
        errors[field.id] = `${field.label}必须是数字`;
        continue;
      }
      if (field.rules?.min !== undefined && num < field.rules.min) {
        errors[field.id] = field.rules.message ?? `${field.label}不能小于 ${field.rules.min}`;
        continue;
      }
      if (field.rules?.max !== undefined && num > field.rules.max) {
        errors[field.id] = field.rules.message ?? `${field.label}不能大于 ${field.rules.max}`;
        continue;
      }
      data[field.id] = num;
      continue;
    }

    if (field.type === "money") {
      const raw = typeof value === "number" ? value : Number(String(value).replace(/[,\s]/g, ""));
      if (!Number.isFinite(raw)) {
        errors[field.id] = `${field.label}必须是数字`;
        continue;
      }
      if (raw < 0) {
        errors[field.id] = `${field.label}不能为负数`;
        continue;
      }
      const precision = field.precision ?? 2;
      const amount = Number(raw.toFixed(precision));
      if (field.rules?.min !== undefined && amount < field.rules.min) {
        errors[field.id] = field.rules.message ?? `${field.label}不能小于 ${field.rules.min}`;
        continue;
      }
      if (field.rules?.max !== undefined && amount > field.rules.max) {
        errors[field.id] = field.rules.message ?? `${field.label}不能大于 ${field.rules.max}`;
        continue;
      }
      data[field.id] = amount;
      continue;
    }

    if (field.type === "dateRange") {
      const range = (typeof value === "object" && value !== null ? value : {}) as {
        start?: unknown;
        end?: unknown;
      };
      const start = String(range.start ?? "").trim();
      const end = String(range.end ?? "").trim();

      if (!start && !end) {
        if (field.required) errors[field.id] = requiredMessage(field);
        continue;
      }
      if (!DATE_RE.test(start) || !DATE_RE.test(end)) {
        errors[field.id] = `${field.label}需要同时选择开始与结束日期`;
        continue;
      }
      if (start > end) {
        errors[field.id] = `${field.label}的结束日期不能早于开始日期`;
        continue;
      }
      data[field.id] = { start, end };
      continue;
    }

    if (field.type === "user") {
      const userId = String(value).trim();
      if (!/^[A-Za-z0-9_-]{6,40}$/.test(userId)) {
        errors[field.id] = `请选择有效的${field.label}`;
        continue;
      }
      data[field.id] = userId;
      continue;
    }

    if (field.type === "switch") {
      data[field.id] = value === true || value === "true";
      continue;
    }

    // 附件字段存的是附件 id，不在客户端校验是否存在（由服务端按租户复核）
    if (field.type === "file") {
      const idPattern = /^[A-Za-z0-9_-]{8,40}$/;

      if (field.multiple) {
        const list = (Array.isArray(value) ? value : [value])
          .map((item) => String(item).trim())
          .filter(Boolean);

        if (list.length === 0) {
          if (field.required) errors[field.id] = requiredMessage(field);
          continue;
        }
        if (list.length > MAX_FILES) {
          errors[field.id] = `${field.label}最多上传 ${MAX_FILES} 个附件`;
          continue;
        }
        if (list.some((id) => !idPattern.test(id))) {
          errors[field.id] = `${field.label}附件无效，请重新上传`;
          continue;
        }
        data[field.id] = list;
        continue;
      }

      const fileId = String(value).trim();
      if (!idPattern.test(fileId)) {
        errors[field.id] = `${field.label}附件无效，请重新上传`;
        continue;
      }
      data[field.id] = fileId;
      continue;
    }

    if (field.type === "checkbox") {
      const list = Array.isArray(value) ? value.map(String) : [String(value)];
      if (field.dictionaryCode) {
        // 选项来自字典，值域由提交时的服务端复核
        data[field.id] = list;
        continue;
      }
      const allowed = new Set((field.options ?? []).map((option) => option.value));
      const invalid = list.find((item) => !allowed.has(item));
      if (invalid) {
        errors[field.id] = `${field.label}包含无效选项`;
        continue;
      }
      data[field.id] = list;
      continue;
    }

    const text = String(value).trim();

    // 用字典的字段不在这里校验：选项是动态的，由提交时的服务端复核
    if (!field.dictionaryCode && (field.type === "select" || field.type === "radio")) {
      const allowed = (field.options ?? []).map((option) => option.value);
      if (!allowed.includes(text)) {
        errors[field.id] = `请选择有效的${field.label}`;
        continue;
      }
    }

    if (field.type === "email" && !EMAIL_RE.test(text)) {
      errors[field.id] = "邮箱格式不正确";
      continue;
    }

    if (field.type === "phone" && !PHONE_RE.test(text)) {
      errors[field.id] = "手机号格式不正确";
      continue;
    }

    if (field.type === "date" && !DATE_RE.test(text)) {
      errors[field.id] = "日期格式应为 YYYY-MM-DD";
      continue;
    }

    if (field.rules?.minLength !== undefined && text.length < field.rules.minLength) {
      errors[field.id] = field.rules.message ?? `${field.label}至少 ${field.rules.minLength} 个字符`;
      continue;
    }

    if (field.rules?.maxLength !== undefined && text.length > field.rules.maxLength) {
      errors[field.id] = field.rules.message ?? `${field.label}不能超过 ${field.rules.maxLength} 个字符`;
      continue;
    }

    if (field.rules?.pattern) {
      try {
        const re = new RegExp(field.rules.pattern);
        if (!re.test(text)) {
          errors[field.id] = field.rules.message ?? `${field.label}格式不正确`;
          continue;
        }
      } catch {
        errors[field.id] = "校验规则配置有误";
        continue;
      }
    }

    data[field.id] = text;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data };
}

/** 金额展示：千分位 + 币种，表单渲染与详情页共用 */
export function formatMoney(value: unknown, currency = "元", precision = 2): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "—";
  const text = num.toLocaleString("zh-CN", {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
  return `${text} ${currency}`;
}

/** 日期区间展示 */
export function formatDateRange(value: unknown): string {
  if (typeof value !== "object" || value === null) return "—";
  const range = value as { start?: unknown; end?: unknown };
  const start = String(range.start ?? "");
  const end = String(range.end ?? "");
  if (!start && !end) return "—";
  return `${start} 至 ${end}`;
}
