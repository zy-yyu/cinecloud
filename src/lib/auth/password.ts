export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** 常见弱口令，直接拒绝——这类密码在字典攻击里排在最前面 */
const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "abc12345",
  "admin123",
  "iloveyou",
  "welcome1",
  "passw0rd",
  "p@ssw0rd",
  "a1234567",
  "qq123456",
]);

/**
 * 密码强度校验：长度 + 至少两类字符 + 非常见弱口令。
 * 返回 null 表示通过，否则返回给用户看的原因。
 */
export function checkPasswordStrength(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `密码至少 ${PASSWORD_MIN_LENGTH} 位`;
  if (password.length > PASSWORD_MAX_LENGTH) return `密码最多 ${PASSWORD_MAX_LENGTH} 位`;

  if (/\s/.test(password)) return "密码不能包含空格";

  // 先判常见口令：这类密码的问题不在复杂度，说"过于常见"更有指导意义
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return "该密码过于常见，请更换";

  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(password),
  ).length;
  if (classes < 2) return "密码需包含字母、数字、符号中的至少两类";

  if (email) {
    const local = email.split("@")[0]?.toLowerCase();
    if (local && local.length >= 4 && password.toLowerCase().includes(local)) {
      return "密码不能包含邮箱账号名";
    }
  }

  return null;
}
