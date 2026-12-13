import { spawn } from "node:child_process";

/**
 * 一键跑全部端到端套件。
 *
 * 用法：
 *   node scripts/verify-all.mjs http://127.0.0.1:3000
 *
 * 与 CI 跑的是同一批脚本；额外包含需要多租户数据的安全/会话/无障碍套件，
 * 上线前或大改之后跑一遍即可。
 */

const base = process.argv[2] ?? "http://127.0.0.1:3000";

const suites = [
  ["冒烟", "e2e-smoke.mjs", [base]],
  ["路由巡检", "e2e-route-sweep.mjs", [base]],
  ["404 行为", "e2e-404.mjs", [base]],
  ["缺失资源 404", "e2e-missing-entity.mjs", [base]],
  ["会签与或签", "e2e-sign-off.mjs", [base]],
  ["引擎行为", "e2e-workflow-engine.mjs", [base]],
  ["引擎边界", "e2e-engine-edges.mjs", [base]],
  ["批量导入", "e2e-import-forms.mjs", [base]],
  ["安全边界", "e2e-security.mjs", [base]],
  ["会话行为", "e2e-session-behavior.mjs", [base]],
  ["无障碍", "e2e-a11y.mjs", [base]],
  ["设计器", "e2e-designer.mjs", [base]],
  ["多租户", "e2e-tenants.mjs", [base]],
  ["知识库", "e2e-knowledge.mjs", [base]],
  ["手机端", "e2e-mobile-sweep.mjs", [base]],
  ["数据自检", "e2e-integrity.mjs", [base]],
];

function run(script, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["scripts/" + script, ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (d) => (output += d.toString()));
    child.stderr.on("data", (d) => (output += d.toString()));
    child.on("close", (code) => resolve({ code, output }));
  });
}

const results = [];
for (const [name, script, args] of suites) {
  process.stdout.write(`\n=== ${name} ===\n`);
  const { code, output } = await run(script, args);
  process.stdout.write(output);
  // 三种汇总格式：X 通过 / Y 失败、X 通过 / Y 有问题、以及逐条编号（1) 2) …）
  const summary = output.match(/结果：(\d+) 通过 \/ (\d+) (?:失败|有问题)/);
  const numbered = output.match(/^\s*\d+\)/gm);
  results.push({
    name,
    ok: code === 0,
    pass: summary ? Number(summary[1]) : numbered ? numbered.length : null,
    fail: summary ? Number(summary[2]) : 0,
  });
}

const failed = results.filter((r) => !r.ok);
const totalPass = results.reduce((sum, r) => sum + (r.pass ?? 0), 0);

console.log("\n================ 汇总 ================");
for (const r of results) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.name.padEnd(12)} ${r.pass ?? "-"} 项`);
}
console.log(`\n合计 ${totalPass} 项断言，${failed.length} 个套件失败`);
process.exit(failed.length > 0 ? 1 : 0);
