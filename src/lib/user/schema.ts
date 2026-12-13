import { z } from "zod";
import { checkPasswordStrength, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth/password";

export const USER_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH };

export const userInputSchema = z.object({
  name: z.string().trim().min(1, "请填写姓名").max(20, "姓名最多 20 个字符"),
  email: z.string().trim().toLowerCase().regex(USER_EMAIL_RE, "邮箱格式不正确"),
  password: z.string().optional(),
  phone: z.string().trim().max(20, "手机号最多 20 个字符").optional(),
  departmentId: z.string().trim().optional(),
  roleCodes: z.array(z.string().trim()).min(1, "至少选择一个角色"),
  status: z.enum(["ACTIVE", "DISABLED"]),
});

/** 新建时必须给密码；编辑时留空表示不改。强度规则与重置密码共用 */
export function validatePassword(
  password: string | undefined,
  required: boolean,
  email?: string,
): string | null {
  if (!password) {
    return required ? "请设置初始密码" : null;
  }
  return checkPasswordStrength(password, email);
}
