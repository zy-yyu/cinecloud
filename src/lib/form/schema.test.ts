import { describe, expect, it } from "vitest";
import { MAX_FILES, formatDateRange, formatMoney, isFieldVisible, validateValues, type FormSchema } from "./schema";

const schema: FormSchema = {
  title: "测试表单",
  fields: [
    { id: "name", type: "text", label: "姓名", required: true, rules: { minLength: 2 } },
    { id: "age", type: "number", label: "年龄", rules: { min: 1, max: 120 } },
    {
      id: "type",
      type: "select",
      label: "类型",
      required: true,
      options: [
        { label: "甲", value: "a" },
        { label: "乙", value: "b" },
      ],
    },
    { id: "needMail", type: "switch", label: "需要邮寄" },
    {
      id: "address",
      type: "textarea",
      label: "收件地址",
      required: true,
      visibleWhen: { field: "needMail", equals: true },
    },
  ],
};

describe("validateValues", () => {
  it("必填字段缺失时报错", () => {
    const result = validateValues(schema, { needMail: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBe("请填写姓名");
      expect(result.errors.type).toBe("请填写类型");
    }
  });

  it("条件字段隐藏时不参与校验", () => {
    const result = validateValues(schema, { name: "张三", type: "a", needMail: false });
    expect(result.ok).toBe(true);
  });

  it("条件字段显示后变为必填", () => {
    const result = validateValues(schema, { name: "张三", type: "a", needMail: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.address).toBe("请填写收件地址");
  });

  it("隐藏字段不进入结果集", () => {
    const result = validateValues(schema, {
      name: "张三",
      type: "a",
      needMail: false,
      address: "不该出现的地址",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.address).toBeUndefined();
  });

  it("数字字段转换成 number", () => {
    const result = validateValues(schema, { name: "张三", type: "a", age: "30" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.age).toBe(30);
  });

  it("数字超出区间时报错", () => {
    const result = validateValues(schema, { name: "张三", type: "a", age: "200" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.age).toContain("不能大于");
  });

  it("选项不在可选范围时报错", () => {
    const result = validateValues(schema, { name: "张三", type: "c" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.type).toContain("有效");
  });

  it("文本长度不足时报错", () => {
    const result = validateValues(schema, { name: "张", type: "a" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.name).toContain("至少");
  });

  it("文本会去除首尾空格", () => {
    const result = validateValues(schema, { name: "  张三  ", type: "a" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.name).toBe("张三");
  });
});

describe("多附件字段", () => {
  const multi: FormSchema = {
    title: "多附件",
    fields: [{ id: "attach", type: "file", label: "证明材料", multiple: true }],
  };

  it("接受多个有效附件 id", () => {
    const result = validateValues(multi, { attach: ["abcdefgh", "ijklmnop"] });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.attach).toEqual(["abcdefgh", "ijklmnop"]);
  });

  it("单个字符串会规范成数组", () => {
    const result = validateValues(multi, { attach: "abcdefgh" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.attach).toEqual(["abcdefgh"]);
  });

  it("超过上限时报错", () => {
    const tooMany = Array.from({ length: MAX_FILES + 1 }, (_, i) => `fileid${String(i).padStart(3, "0")}`);
    const result = validateValues(multi, { attach: tooMany });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.attach).toContain(`最多上传 ${MAX_FILES}`);
  });

  it("含非法 id 时报错", () => {
    const result = validateValues(multi, { attach: ["abcdefgh", "bad id!"] });
    expect(result.ok).toBe(false);
  });

  it("必填但为空时报错", () => {
    const required: FormSchema = {
      title: "多附件",
      fields: [{ id: "attach", type: "file", label: "证明材料", multiple: true, required: true }],
    };
    expect(validateValues(required, { attach: [] }).ok).toBe(false);
  });

  it("单选附件字段仍按字符串处理", () => {
    const single: FormSchema = {
      title: "单附件",
      fields: [{ id: "attach", type: "file", label: "证明材料" }],
    };
    const result = validateValues(single, { attach: "abcdefgh" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.attach).toBe("abcdefgh");
  });
});

describe("金额字段", () => {
  const moneySchema: FormSchema = {
    title: "报销",
    fields: [
      { id: "amount", type: "money", label: "报销金额", required: true, currency: "元", precision: 2, rules: { min: 0.01, max: 50000 } },
    ],
  };

  it("接受合法金额并保留两位小数", () => {
    const result = validateValues(moneySchema, { amount: "1234.567" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.amount).toBe(1234.57);
  });

  it("拒绝负数", () => {
    const result = validateValues(moneySchema, { amount: "-5" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.amount).toContain("不能为负数");
  });

  it("超出上限被拦下", () => {
    const result = validateValues(moneySchema, { amount: "60000" });
    expect(result.ok).toBe(false);
  });

  it("非数字被拦下", () => {
    const result = validateValues(moneySchema, { amount: "abc" });
    expect(result.ok).toBe(false);
  });

  it("必填为空时报错", () => {
    const result = validateValues(moneySchema, {});
    expect(result.ok).toBe(false);
  });
});

describe("日期区间字段", () => {
  const rangeSchema: FormSchema = {
    title: "请假",
    fields: [{ id: "range", type: "dateRange", label: "请假区间", required: true }],
  };

  it("接受合法区间", () => {
    const result = validateValues(rangeSchema, { range: { start: "2026-12-01", end: "2026-12-05" } });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.range).toEqual({ start: "2026-12-01", end: "2026-12-05" });
  });

  it("只填一端会被拦下", () => {
    const result = validateValues(rangeSchema, { range: { start: "2026-12-01", end: "" } });
    expect(result.ok).toBe(false);
  });

  it("结束早于开始会被拦下", () => {
    const result = validateValues(rangeSchema, { range: { start: "2026-12-05", end: "2026-12-01" } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.range).toContain("不能早于");
  });

  it("同一天的区间是合法的", () => {
    const result = validateValues(rangeSchema, { range: { start: "2026-12-05", end: "2026-12-05" } });
    expect(result.ok).toBe(true);
  });
});

describe("展示格式化", () => {
  it("金额带千分位与单位", () => {
    expect(formatMoney(1234.5)).toBe("1,234.50 元");
    expect(formatMoney("88", "元", 0)).toBe("88 元");
  });

  it("非数字金额显示占位符", () => {
    expect(formatMoney("abc")).toBe("—");
  });

  it("日期区间拼接", () => {
    expect(formatDateRange({ start: "2026-12-01", end: "2026-12-05" })).toBe("2026-12-01 至 2026-12-05");
    expect(formatDateRange(null)).toBe("—");
  });
});

describe("人员选择字段", () => {
  const userSchema: FormSchema = {
    title: "指派",
    fields: [{ id: "mentor", type: "user", label: "指导教师", required: true }],
  };

  it("接受合法用户 id", () => {
    const result = validateValues(userSchema, { mentor: "cmxa2zbcd000kdk8j9aysdc0b" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.mentor).toBe("cmxa2zbcd000kdk8j9aysdc0b");
  });

  it("非法格式的 id 被拦下", () => {
    const result = validateValues(userSchema, { mentor: "abc" });
    expect(result.ok).toBe(false);
  });

  it("必填时不能为空", () => {
    const result = validateValues(userSchema, {});
    expect(result.ok).toBe(false);
  });
});

describe("联动显示的条件运算符", () => {
  const base = { id: "extra", type: "text" as const, label: "补充说明" };

  it("缺省按等于判断", () => {
    const field = { ...base, visibleWhen: { field: "kind", equals: "other" } };
    expect(isFieldVisible(field, { kind: "other" })).toBe(true);
    expect(isFieldVisible(field, { kind: "leave" })).toBe(false);
  });

  it("不等于", () => {
    const field = { ...base, visibleWhen: { field: "kind", operator: "notEquals" as const, equals: "leave" } };
    expect(isFieldVisible(field, { kind: "leave" })).toBe(false);
    expect(isFieldVisible(field, { kind: "other" })).toBe(true);
  });

  it("属于其中之一", () => {
    const field = {
      ...base,
      visibleWhen: { field: "level", operator: "in" as const, values: ["urgent", "high"] },
    };
    expect(isFieldVisible(field, { level: "urgent" })).toBe(true);
    expect(isFieldVisible(field, { level: "low" })).toBe(false);
  });

  it("为空时显示", () => {
    const field = { ...base, visibleWhen: { field: "remark", operator: "empty" as const } };
    expect(isFieldVisible(field, { remark: "" })).toBe(true);
    expect(isFieldVisible(field, {})).toBe(true);
    expect(isFieldVisible(field, { remark: "有内容" })).toBe(false);
  });

  it("没有联动条件时始终显示", () => {
    expect(isFieldVisible(base, {})).toBe(true);
  });

  it("隐藏字段不参与校验也不进入结果", () => {
    const schema2: FormSchema = {
      title: "条件表单",
      fields: [
        { id: "need", type: "switch", label: "需要邮寄" },
        {
          id: "address",
          type: "text",
          label: "地址",
          required: true,
          visibleWhen: { field: "need", equals: true },
        },
      ],
    };
    const hidden = validateValues(schema2, { need: false });
    expect(hidden.ok).toBe(true);
    if (hidden.ok) expect(hidden.data.address).toBeUndefined();

    const shown = validateValues(schema2, { need: true });
    expect(shown.ok).toBe(false);
  });
});

describe("邮箱、手机号与日期字段", () => {
  const schema = {
    title: "联系信息",
    fields: [
      { id: "mail", type: "email" as const, label: "邮箱" },
      { id: "tel", type: "phone" as const, label: "手机号" },
      { id: "day", type: "date" as const, label: "日期" },
    ],
  };

  it("合法邮箱与手机号通过", () => {
    const result = validateValues(schema, { mail: "a@b.edu", tel: "13800001111", day: "2026-12-20" });
    expect(result.ok).toBe(true);
  });

  it("邮箱格式不对被拦下", () => {
    const result = validateValues(schema, { mail: "not-an-email", tel: "13800001111", day: "2026-12-20" });
    expect(result.ok).toBe(false);
  });

  it("手机号位数不对被拦下", () => {
    const result = validateValues(schema, { mail: "a@b.edu", tel: "1380000", day: "2026-12-20" });
    expect(result.ok).toBe(false);
  });

  it("日期格式不对被拦下", () => {
    const result = validateValues(schema, { mail: "a@b.edu", tel: "13800001111", day: "2026/12/20" });
    expect(result.ok).toBe(false);
  });

  it("空值不触发格式校验（非必填）", () => {
    const result = validateValues(schema, {});
    expect(result.ok).toBe(true);
  });
});

