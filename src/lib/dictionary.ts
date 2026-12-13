import { prisma } from "@/lib/db";

export type DictionaryOption = { label: string; value: string };

/** 读一组字典的可用选项（按排序号），表单渲染与提交校验共用 */
export async function loadDictionaryOptions(
  tenantId: string,
  codes: string[],
): Promise<Record<string, DictionaryOption[]>> {
  const unique = [...new Set(codes.filter(Boolean))];
  if (unique.length === 0) return {};

  const rows = await prisma.dictionary.findMany({
    where: { tenantId, code: { in: unique } },
    select: {
      code: true,
      items: {
        where: { enabled: true },
        orderBy: [{ sort: "asc" }, { label: "asc" }],
        select: { label: true, value: true },
      },
    },
  });

  const result: Record<string, DictionaryOption[]> = {};
  for (const row of rows) result[row.code] = row.items;
  return result;
}

/** 表单里所有引用到字典的 code */
export function collectDictionaryCodes(fields: { dictionaryCode?: string }[]): string[] {
  return [...new Set(fields.map((field) => field.dictionaryCode).filter((code): code is string => Boolean(code)))];
}

/** 解析「显示名|值」的多行文本；只写显示名时值等于显示名 */
export function parseItemLines(text: string): { label: string; value: string; sort: number }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [label, value] = line.split("|").map((part) => part.trim());
      return { label, value: value || label, sort: index };
    });
}
