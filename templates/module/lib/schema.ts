import { z } from "zod";

/** 通用字段示例：按业务替换 title / description / status 即可 */
export const __MOD__InputSchema = z.object({
  title: z.string().trim().min(1, "请填写标题").max(60, "标题最多 60 个字符"),
  description: z.string().trim().max(500, "说明最多 500 个字符").optional(),
  status: z.enum(["OPEN", "DONE"]),
});

export type __Model__Input = z.infer<typeof __MOD__InputSchema>;
