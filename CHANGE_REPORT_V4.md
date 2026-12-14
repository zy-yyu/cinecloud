# CHANGE_REPORT_V4 —— 质量脚本的覆盖盲区

> 变更包：12_变更交付包_v4。四条的共同主题是「登录后的页面与新增模块没被质量脚本覆盖」。
> 环境：生产构建（`pnpm build` 后 `pnpm start`，端口 3210）+ `pnpm db:seed` 演示数据。

## 总览

| 编号 | 变更 | 结论 | 证据 |
| --- | --- | --- | --- |
| 01 | 性能基线扩到登录后 | **ACCEPT** | 五页实测 91–172ms、274–313KB，全在预算内 |
| 02 | 数据自检补评价 | **ACCEPT** | 新增 3 项，21/21 通过；并查出种子数据 2 条不一致后修复 |
| 03 | 可访问性扩到后台 | **ACCEPT** | 扩到 10 页，发现并修复 3 个真实问题，复测全绿 |
| 04 | README 目录结构 | **PARTIAL** | 目录段原本已存在（v4 判断过时）；补了一句设计要点 |

## 01 性能实测

登录态注入方式：与 `scripts/shots.mjs` 一致——先 `POST /api/auth/login` 取 token，再 `context.addInitScript` 写入 `localStorage` 的 `cinecloud.token` / `cinecloud.user`，然后 `goto`。预算未放宽（load ≤ 3000ms、传输 ≤ 1.8MB）。

`node scripts/perf.mjs http://127.0.0.1:3210`：

```
  ✓ /                    TTFB   42ms · DOM  169ms · load  172ms · 29 请求 · 279KB
  ✓ /audience            TTFB    5ms · DOM   29ms · load  143ms · 40 请求 · 282KB
  ✓ /merchant            TTFB    4ms · DOM   27ms · load  117ms · 41 请求 · 313KB
  ✓ /merchant/schedule   TTFB    5ms · DOM   24ms · load   91ms · 41 请求 · 312KB
  ✓ /admin/analytics     TTFB   19ms · DOM   40ms · load  130ms · 31 请求 · 274KB

首屏性能在预算内
```

结论：

- 最重的运营看板（五组聚合：今日场次、票房趋势、分时售票、库存告警、待办）load **117ms**、传输 **313KB**，与首页同量级，不是性能风险点。
- 后台分析页 load 130ms、传输 274KB；排片页 91ms、312KB。
- 全部在 3000ms / 1.8MB 预算内，无需定位优化项。
- 页面列表由 3 页扩到 5 页（`perf.mjs`），登录页不再作为性能样本。

## 02 数据自检

在 `scripts/check-data.ts` 追加三项（实现用 Prisma 查询，表名映射：`biz_review` / `biz_ticket_order` / `biz_ticket`）：

| 检查项 | 判定 |
| --- | --- |
| 评价指向不存在的订单 | `biz_review.order_no` 必须能在 `biz_ticket_order` 找到 |
| 同一订单存在多条评价 | `(order_no, member_id)` 分组计数 > 1 即失败 |
| 评价所在订单没有已核验的票 | 订单下必须有 `ticket_status = 1` 的票 |

`pnpm check:data` 输出（21 项）：

```
  ✓ 评价指向不存在的订单
  ✓ 同一订单存在多条评价
  ✓ 评价所在订单没有已核验的票
数据一致性检查通过
```

**发现并修复的真实问题**：第一次运行第 3 项报「2 条」，原因是 v1 的评价种子数据挂在已支付但未核验的订单上。修复方式不是放宽检查，而是让种子数据自洽：评价对应的订单核验一张票，并补一条 `biz_gate_log`（`verify_result=1`，核验时间在场次开始后 5 分钟）。修复后 21 项全绿，且第 14 项「核验日志与票状态不一致」同时通过。

README 验收清单中的「18 项」已同步改为「21 项」。

## 03 可访问性

`scripts/a11y.mjs` 从 8 页扩到 10 页，新增登录后的 `/merchant` 与 `/admin/analytics`。

首次运行发现 3 个真实问题：

```
  ✗ /merchant
      - 页面没有 h1
      - 表单控件没有标签: INPUT
  ✗ /admin/analytics
      - 页面没有 h1
```

修复（未隐藏任何元素）：

1. `src/components/pc.tsx`：在 `<main>` 内补 `<h1 className="sr-only">{title}</h1>`，让运营端/后台所有页面都有页面级标题（视觉不变）。
2. `src/app/merchant/client.tsx`：定价系数输入框补 `aria-label={`${rule.ruleName} 定价系数`}`。

复测：

```
  ✓ /  ✓ /audience  ✓ /audience/login  ✓ /audience/orders  ✓ /audience/member
  ✓ /merchant/login  ✓ /admin/login  ✓ /staff/login  ✓ /merchant  ✓ /admin/analytics
无障碍基础检查通过
```

## 04 README 目录结构

**PARTIAL**：README 已有 `## 目录` 小节（树形列出 `prisma/`、`src/app/`、`src/lib/rules/`、`src/lib/api/`、`docs/`、`scripts/`），v4 的「没有目录结构」判断已过时，因此不重复添加。

只补了一句设计要点：

> 业务规则抽成 `src/lib/rules` 下的纯函数（定价、退改签、票码、分账、评价），可脱离数据库单测，rules 目录行覆盖率 100%。

## 风险提示

- `pc.tsx` 的改动给所有运营端/后台页面加了视觉隐藏的 `h1`，不改变布局；`a11y.mjs` 10 页通过。
- 种子改动只影响演示数据（多 2 张已核验票与 2 条闸机日志），不影响业务逻辑；`check-data` 21/21、`serial` 相关检查均通过。
- 回归：`pnpm check` 通过、`pnpm test` 54 项、`pnpm build` 通过、smoke 27/27、acceptance 59/59、concurrency 5/5、check-data 21/21。
- 性能脚本新增登录请求，运行前需服务已启动；CI 中对 perf/a11y 未做门禁（依赖本机浏览器），仍是本地质量脚本。
