// 读取 psql 导出的 csv（id,storage_key），删除对应文件
import { readFileSync, unlinkSync, existsSync } from "node:fs";
import path from "node:path";

const csvPath = process.argv[2];
const uploadRoot = process.argv[3] ?? "uploads";

const lines = readFileSync(csvPath, "utf8").split(/\r?\n/).filter(Boolean);
let deleted = 0;
let missing = 0;

for (const line of lines) {
  const parts = line.split(",");
  const key = parts[1]?.trim();
  if (!key) continue;
  const file = path.join(uploadRoot, key);
  if (existsSync(file)) {
    unlinkSync(file);
    deleted += 1;
  } else {
    missing += 1;
  }
}

console.log(JSON.stringify({ rows: lines.length, deleted, missing }));
