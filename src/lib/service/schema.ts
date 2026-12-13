import { z } from "zod";

/** 事项编码：小写字母开头，仅含小写字母、数字与短横线 */
export const SERVICE_CODE_RE = /^[a-z][a-z0-9-]{2,31}$/;

export const serviceItemInputSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(SERVICE_CODE_RE, "编码需以小写字母开头，仅含小写字母、数字与短横线，长度 3-32"),
  name: z.string().trim().min(1, "请填写事项名称").max(40, "名称最多 40 个字符"),
  category: z.string().trim().max(20, "分类最多 20 个字符").optional(),
  description: z.string().trim().max(200, "描述最多 200 个字符").optional(),
  formCode: z.string().trim().min(1, "请选择表单"),
  workflowCode: z.string().trim().min(1, "请选择流程"),
  sort: z.number().int().min(0, "排序不能为负").max(9999, "排序最大 9999"),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});
