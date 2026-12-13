#!/usr/bin/env node
// 把底座初始化成一个新项目：写入站点信息与初始租户配置到 .env.local
//
// 用法：
//   node scripts/init-project.mjs \
//     --name "实训管理平台" --short "实训" \
//     --tenant-name "示例学院" --tenant-code example \
//     --admin admin@example.edu --password "Init@2026" --minimal
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const ENV_FILE = ".env.local";

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith("--")) continue;
    const name = key.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[name] = "true";
    } else {
      args[name] = next;
      i += 1;
    }
  }
  return args;
}

const args = parseArgs(process.argv);

if (args.help || Object.keys(args).length === 0) {
  console.log(`用法：node scripts/init-project.mjs [选项]

  --name <名称>          站点全名，例如 "实训管理平台"
  --short <简称>         站点简称，例如 "实训"
  --tagline <标语>       一句话定位
  --tenant-name <名称>   初始租户名，例如 "示例学院"
  --tenant-code <编码>   租户编码，小写字母数字，例如 "example"
  --admin <邮箱>         初始管理员邮箱
  --password <密码>      初始管理员密码（至少 8 位）
  --minimal             只建一个租户与管理员，不灌演示数据
  --dry-run             只打印将要写入的内容，不落盘

示例：
  node scripts/init-project.mjs --name "实训管理平台" --short "实训" \\
    --tenant-name "示例学院" --tenant-code example \\
    --admin admin@example.edu --password "Init@2026" --minimal
`);
  process.exit(0);
}

const errors = [];
if (args.password && args.password.length < 8) errors.push("密码至少 8 位");
if (args["tenant-code"] && !/^[a-z][a-z0-9-]{1,31}$/.test(args["tenant-code"])) {
  errors.push("租户编码需以小写字母开头，只含小写字母、数字与短横线");
}
if (args.admin && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(args.admin)) errors.push("管理员邮箱格式不正确");

if (errors.length > 0) {
  console.error("参数有误：");
  for (const error of errors) console.error("  - " + error);
  process.exit(1);
}

const mapping = {
  NEXT_PUBLIC_SITE_NAME: args.name,
  NEXT_PUBLIC_SITE_SHORT_NAME: args.short,
  NEXT_PUBLIC_SITE_TAGLINE: args.tagline,
  SEED_TENANT_NAME: args["tenant-name"],
  SEED_TENANT_CODE: args["tenant-code"],
  SEED_ADMIN_EMAIL: args.admin,
  SEED_ADMIN_PASSWORD: args.password,
  SEED_MINIMAL: args.minimal ? "1" : undefined,
};

const entries = Object.entries(mapping).filter(([, value]) => value !== undefined && value !== "");

if (entries.length === 0) {
  console.error("没有提供任何需要写入的配置项");
  process.exit(1);
}

// 读取已有内容，保留其它配置行
const existing = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
const lines = existing.split(/\r?\n/).filter((line, index, all) => !(index === all.length - 1 && line === ""));

const managed = new Set(entries.map(([key]) => key));
const kept = lines.filter((line) => {
  const match = line.match(/^([A-Z0-9_]+)=/);
  return !match || !managed.has(match[1]);
});

const block = [
  "",
  "# ---------- 由 scripts/init-project.mjs 写入 ----------",
  ...entries.map(([key, value]) => `${key}="${String(value).replace(/"/g, '\\"')}"`),
  "",
];

const output = [...kept, ...block].join("\n");

console.log("将写入 " + ENV_FILE + "：");
console.log(block.filter(Boolean).join("\n"));

if (args["dry-run"]) {
  console.log("\n[dry-run] 未写入文件");
  process.exit(0);
}

writeFileSync(ENV_FILE, output, "utf8");
console.log("\n已写入 " + ENV_FILE);

console.log(`
下一步：
  1. 确认数据库连接：编辑 .env.local 里的 DATABASE_URL
  2. 初始化数据：    pnpm db:reset      （会清空数据库并重新灌入）
     或者只灌种子：    pnpm db:seed
  3. 启动：          pnpm dev
  4. 用 ${args.admin ?? "种子里的管理员邮箱"} 登录
`);

if (!args.minimal) {
  console.log("提示：未指定 --minimal，将灌入演示租户与演示表单/流程。正式项目建议加 --minimal。");
}
