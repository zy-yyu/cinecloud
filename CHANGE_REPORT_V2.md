# CHANGE_REPORT_V2 —— 质量与证据自检记录

> 变更包：10_变更交付包_v2。四条变更均先自检再决定，证据见下文。
> 环境：Windows 11 + Node 24，生产构建（`pnpm build` 后 `pnpm start`，端口 3210），非 dev 模式。

## 总览

| 编号 | 变更 | 结论 | 一句话说明 |
| --- | --- | --- | --- |
| 01 | 性能与可访问性基线 | ACCEPT | 三页首屏 104–151ms、207–221KB，a11y 8 页无 critical，均有脚本输出 |
| 02 | 测试覆盖率 | ACCEPT | rules 行覆盖 100%、分支 98.36%；补 6 条测试后达标 |
| 03 | 截图分辨率 | ACCEPT | review-film.png 已重拍为 780×1688（2x），并放入 docs/assets |
| 04 | 需求口径 | ACCEPT | 代码无退差半成品；docs/01 新增「退差本期不实现」口径说明 |

## 01 性能与可访问性

命令与输出（`node scripts/perf.mjs http://127.0.0.1:3210`）：

```
  ✓ /                TTFB    7ms · DOM  101ms · load  104ms · 12 请求 · 207KB
  ✓ /audience        TTFB    4ms · DOM   33ms · load  151ms · 14 请求 · 221KB
  ✓ /merchant/login  TTFB    4ms · DOM   25ms · load  111ms · 14 请求 · 216KB

首屏性能在预算内
```

命令与输出（`node scripts/a11y.mjs http://127.0.0.1:3210`）：

```
  ✓ /
  ✓ /audience
  ✓ /audience/login
  ✓ /audience/orders
  ✓ /audience/member
  ✓ /merchant/login
  ✓ /admin/login
  ✓ /staff/login

无障碍基础检查通过
```

结论与理由：

- 三页 load 分别为 104ms / 151ms / 111ms，均远低于 3000ms 预算；传输体积 207–221KB，远低于 1.8MB。
- 请求数 12–14 个，均为页面首次加载资源；三页都没有轮询或同一接口连续请求，未发现重复请求。
- a11y 检查覆盖 8 个页面，图片 alt、按钮可访问名、输入框标签均无 critical 项。
- 另在每一轮回归中持续跑这两个脚本，历史记录一致（见提交历史）。

修改的文件：无（已达标，只记录证据）。

## 02 覆盖率

命令与输出：

```
pnpm add -D @vitest/coverage-v8@5.1.2
pnpm exec vitest run --coverage --coverage.include=src/lib/rules/**/*.ts --coverage.reporter=text --coverage.reporter=text-summary
```

```
 % Coverage report from v8
---------------|---------|----------|---------|---------|-------------------
File           | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
---------------|---------|----------|---------|---------|-------------------
All files      |   99.11 |    98.36 |   96.96 |     100 |
 after-sale.ts |     100 |      100 |     100 |     100 |
 member.ts     |     100 |      100 |     100 |     100 |
 pricing.ts    |     100 |    92.85 |     100 |     100 | 17
 review.ts     |     100 |      100 |     100 |     100 |
 schedule.ts   |     100 |      100 |     100 |     100 |
 settlement.ts |     100 |      100 |     100 |     100 |
 ticket.ts     |    92.3 |      100 |   88.88 |     100 |
---------------|---------|----------|---------|---------|-------------------
Statements   : 99.11% ( 112/113 )
Branches     : 98.36% ( 60/61 )
Functions    : 96.96% ( 32/33 )
Lines        : 100% ( 96/96 )
```

结论与理由：

- rules 目录行覆盖率 **100%**，高于 80% 目标；分支 98.36%，唯一未覆盖分支是 `pricing.ts` 第 17 行的防御分支（时段系数为 0 的兜底），属于不可能输入。
- 初次自检时 lines 92.7%、schedule.ts 0%、ticket.ts 54.5%，因此补了 6 条测试：
  - `ticket.test.ts`：二维码 UUID 32 位十六进制；订单号格式与长度（覆盖 `qrUuid`、`orderNo`）。
  - `schedule.test.ts`：同厅重叠/首尾相接/不同厅/列表任一冲突（覆盖 `conflicts`、`hasConflict`）。
- 测试总数 48 → 54，未删除或跳过任何断言。
- 安装了 `@vitest/coverage-v8@5.1.2`（开发依赖，不进入运行时）。

修改的文件：`package.json`、`pnpm-lock.yaml`、`src/lib/rules/ticket.test.ts`、`src/lib/rules/schedule.test.ts`（新增）、`docs/03-验收对照.md`（单测计数 54）。

## 03 截图

文件尺寸：

```
_shots/review-film.png        780 × 1688
docs/assets/review-film.png   780 × 1688
```

结论：

- 原图 390×844（1x），已用 `deviceScaleFactor: 2`、视口 390×844 重拍，现为 780×1688（2x），与文档其余截图一致。
- 同时复制一份到 `docs/assets/review-film.png`，便于直接插入文档。
- 截图内容：影片详情页「观众评价」区（平均分、脱敏昵称、星级、内容、时间），使用种子数据。

修改的文件：`docs/assets/review-film.png`（新增）。

## 04 需求口径

代码中是否残留退差逻辑：

- 全仓检索 `退差`、`差价`：代码侧只有「改签补差价」（`after-sale.ts` 的 `quoteChange`、改签页与退改签表格），属于既有已验收功能，与 AC10 的「观影不满意半价退差」不是同一件事。
- 没有退差相关的接口、字段、注释掉的代码或半成品页面。

文档中是否有过期描述：

- `README.md` 与 `docs/` 未把「退差」描述为已实现；`CHANGE_REPORT.md`（v1）第 4 节已注明「未实现 AC10 的退差价部分」。
- 在 `docs/01-业务规则实现.md` 新增第 12 节（评价实现）与第 13 节（退差口径），写明：
  - 评价：已实现，接口与唯一约束位置；
  - 退差：本期不实现，原因是退差申请窗口（开映后 30 分钟内）与退票规则（开映前 30 分钟内不受理）在同一时间窗结论相反，需业务方重新定义边界；代码与文档均不含退差实现。

## 未能完成项

无。

## 风险提示

- 本次只新增测试、文档与一张截图，未改动任何运行时业务逻辑；v1 已验收的评价、订单、核验等行为不变。
- 回归结果（本机生产构建 + 最新种子数据）：
  - `pnpm check` 通过；`pnpm build` 通过；`pnpm test` 54 项通过。
  - `node scripts/smoke.mjs` 27/27；`node scripts/acceptance.mjs` 59/59；`node scripts/concurrency.mjs` 5/5；`scripts/check-data.ts` 18/18。
  - `node scripts/perf.mjs` 与 `node scripts/a11y.mjs` 见第 01 节。
- 覆盖率命令使用 `--coverage.include` 参数限定在 `src/lib/rules`，未改 `vitest.config.ts`；如需在 CI 中固化，可后续把该参数写入配置或脚本，本次未做以免影响既有测试命令。
