#!/usr/bin/env node
/**
 * 业务模块脚手架：从 templates/module 复制文件并替换占位符。
 *
 * 用法：node scripts/scaffold.mjs <模块名> <中文名>
 * 示例：node scripts/scaffold.mjs repair 报修单
 *
 * Prisma 模型与迁移 SQL 见 docs/03-开发/02-新增业务模块.md
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [, , rawName, rawLabel] = process.argv;

if (!rawName || !rawLabel) {
  console.error("用法：node scripts/scaffold.mjs <模块名> <中文名>");
  console.error("示例：node scripts/scaffold.mjs repair 报修单");
  process.exit(1);
}

const mod = rawName.toLowerCase();
if (!/^[a-z][a-z0-9]{1,19}$/.test(mod)) {
  console.error("模块名需小写字母开头，仅含小写字母与数字，长度 2-20");
  process.exit(1);
}

const Model = mod.charAt(0).toUpperCase() + mod.slice(1);
const CN = rawLabel;

const here = path.dirname(fileURLToPath(import.meta.url));
const templateRoot = path.join(here, "..", "templates", "module");
const root = process.cwd();

const plan = [
  ["lib/schema.ts", "src/lib/" + mod + "/schema.ts"],
  ["lib/schema.test.ts", "src/lib/" + mod + "/schema.test.ts"],
  ["actions.ts", "src/app/console/" + mod + "/actions.ts"],
  ["page.tsx", "src/app/console/" + mod + "/page.tsx"],
  ["form.tsx", "src/app/console/" + mod + "/" + mod + "-form.tsx"],
  ["new-page.tsx", "src/app/console/" + mod + "/new/page.tsx"],
  ["edit-page.tsx", "src/app/console/" + mod + "/[id]/page.tsx"],
];

function fill(text) {
  return text
    .split("__Model__").join(Model)
    .split("__MOD__").join(mod)
    .split("__CN__").join(CN);
}

for (const [from, to] of plan) {
  const content = await readFile(path.join(templateRoot, from), "utf8");
  const target = path.join(root, to);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, fill(content), "utf8");
  console.log("生成 " + to);
}

console.log("");
console.log("已生成 " + plan.length + " 个文件。");
console.log("还需要手动完成：");
console.log("  1. 按 docs/03-开发/02-新增业务模块.md 添加 Prisma 模型");
console.log("  2. npx prisma generate");
console.log("  3. 应用迁移 SQL 并在 _prisma_migrations 登记");
console.log("  4. 在 src/lib/navigation.ts 挂上菜单");
