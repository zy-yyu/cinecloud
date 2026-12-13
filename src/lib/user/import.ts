import { randomInt } from "node:crypto";
import { USER_EMAIL_RE } from "./schema";

export type UserImportRow = {
  line: number;
  name: string;
  email: string;
  roleCodes: string[];
  departmentCode: string | null;
  password: string | null;
};

export type UserImportIssue = { line: number; email: string; message: string };

export type UserParseResult = { rows: UserImportRow[]; issues: UserImportIssue[] };

const LOWER = "abcdefghijkmnopqrstuvwxyz";
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DIGIT = "23456789";
const SYMBOL = "@#%+=?";

/** 生成一个满足密码策略的随机初始密码 */
export function generatePassword(length = 12): string {
  const pools = [LOWER, UPPER, DIGIT, SYMBOL];
  const chars = pools.map((pool) => pool[randomInt(pool.length)]);

  const all = pools.join("");
  while (chars.length < length) chars.push(all[randomInt(all.length)]);

  // 打乱，避免固定以某类字符开头
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/**
 * 解析用户批量导入文本。
 * 每行：姓名,邮箱,角色编码[,部门编码][,初始密码]
 * 多个角色用 ; 或 | 分隔；# 开头为注释。
 */
export function parseUserImport(text: string): UserParseResult {
  const rows: UserImportRow[] = [];
  const issues: UserImportIssue[] = [];
  const seen = new Map<string, number>();

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    const cells = trimmed.split(/[,，\t]/).map((cell) => cell.trim());
    const [name, email, rolesText, departmentCode = "", password = ""] = cells;

    if (!name) {
      issues.push({ line, email: email ?? "", message: "缺少姓名" });
      return;
    }
    if (!email || !USER_EMAIL_RE.test(email)) {
      issues.push({ line, email: email ?? "", message: "邮箱格式不正确" });
      return;
    }

    const lowerEmail = email.toLowerCase();
    if (seen.has(lowerEmail)) {
      issues.push({ line, email: lowerEmail, message: `邮箱重复（首次出现在第 ${seen.get(lowerEmail)} 行）` });
      return;
    }

    const roleCodes = (rolesText ?? "")
      .split(/[;|;|]/)
      .map((code) => code.trim())
      .filter(Boolean);

    if (roleCodes.length === 0) {
      issues.push({ line, email: lowerEmail, message: "至少需要一个角色编码" });
      return;
    }

    seen.set(lowerEmail, line);
    rows.push({
      line,
      name,
      email: lowerEmail,
      roleCodes,
      departmentCode: departmentCode || null,
      password: password || null,
    });
  });

  return { rows, issues };
}
