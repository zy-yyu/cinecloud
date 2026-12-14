# CHANGE_REPORT_HARDENING_R2 —— 第 2 轮：结算日期与索引一致性

> 输入：`End2.0/变更交付包_第2轮_结算日期与索引一致性.md`（D-1 ~ D-3）。
> 结果：D-1 已修、D-2 已修（选 a：去掉 schema 里的自定义 name）、D-3 已修（并顺带修掉验收中暴露的接单时间时区偏差）。
> 未改接口、未改前端、未升级依赖、未改 `0_init`；三份课程文档未动。

## 总览

| 项 | 内容 | 状态 |
| --- | --- | --- |
| D-1 | 结算周期入库日期偏移（period_start 早一天） | 已修 |
| D-2 | Prisma 唯一索引 name 与迁移/数据库不一致 | 已修（方案 a） |
| D-3 | 自动补货工单没有 planTime，超时分支不可达 | 已修 |

改动文件（6 个）：

- `src/app/api/admin/settlements/generate/route.ts`
- `src/app/api/concession/orders/route.ts`
- `src/app/api/staff/work-orders/[woId]/accept/route.ts`
- `prisma/schema.prisma`
- `docs/01-业务规则实现.md`（仓库内部文档，补一行）
- 无新增迁移目录

---

## D-1 结算日期偏移

**改了什么**

`generate` 接口把「存储日期」与「票房统计窗口」拆开：

```ts
// 入库（date 列）：UTC 零点
const periodStartDate = new Date(`${body.periodStart}T00:00:00.000Z`);
const periodEndDate = new Date(`${body.periodEnd}T00:00:00.000Z`);
// 票房统计仍按本地日界（原业务口径不变）
const rangeStart = new Date(`${body.periodStart}T00:00:00`);
const rangeEnd = new Date(`${body.periodEnd}T23:59:59`);
```

- 预检（同周期防重）直接拿请求日期字符串与 `row.periodStart / periodEnd` 的 ISO 日期比较；
- `settlement.create` 的 `periodStart / periodEnd` 改用 UTC 零点；
- 订单查询仍用本地窗口 `rangeStart / rangeEnd`，口径与修复前一致；
- 唯一索引随 C-2/D-1 一起生效，偏移修复后索引锁的是正确日期。

**怎么验**（本机数据库时区 Asia/Shanghai，+08，能复现原问题）

```
D-1 库中周期: 2026-07-01 ~ 2026-12-31 | 请求: 2026-07-01 ~ 2026-12-31
D-1 票房: 生成=10822 期望(本地窗口)=10822 一致: true
D-1 重复生成: 400 智影国际影城 · 中心店 在 2026-07-01 至 2026-12-31 已生成结算单（#244），不能重复生成
```

- 修复前同请求会存成 `2026-06-30 ~ 2026-12-31`（交付包实测 `#240/#241`）；修复后 `to_char(period_start)` 与请求一致。
- 周期票房 10822 与按同一本地窗口直接聚合订单的期望值完全一致（条数与金额口径未变）。
- 同参数二次生成 400 并带已存在单号，不产生新行。
- 旧偏移数据：#240/#241 等历史结算单已在本地通过 `pnpm db:seed` 清空重建；**重建方法：`pnpm db:seed`（清空业务表重灌）或删库后 `pnpm db:migrate` + `pnpm db:seed`**，无需手工 SQL。

---

## D-2 唯一索引命名一致性

**改了什么（方案 a）**

`prisma/schema.prisma` 去掉两处自定义索引名，让 Prisma 默认名与迁移、数据库中的实际索引名一致：

```diff
- @@unique([orderNo, memberId], name: "uk_review_order_member")
+ @@unique([orderNo, memberId])

- @@unique([cinemaId, periodStart, periodEnd], name: "uk_settlement_period")
+ @@unique([cinemaId, periodStart, periodEnd])
```

对应的实际索引名：

- `biz_review_order_no_member_id_key`（0_init 创建）
- `biz_settlement_cinema_id_period_start_period_end_key`（20261214213000 创建）
- `biz_want_watch_film_id_member_id_key`（0_init 创建，原本就未写 name）

**怎么验**

```bash
$ pnpm exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
-- This is an empty migration.
```

- 不再需要新增改名迁移，也未改 `0_init` / 既有迁移；`prisma migrate dev` 不会再想生成改名迁移。
- 不影响运行与验收：迁移后的空库 `0_init` + `20261214213000` 仍与 schema 一致（CI 已用 `prisma migrate deploy` 验证）。

---

## D-3 自动补货工单的计划时间

**改了什么**

- `src/app/api/concession/orders/route.ts`：库存低于阈值自动生成补货工单时补 `planTime: new Date(Date.now() + 2 * 60 * 60 * 1000)`（2 小时内应完成补货）。
- **验收中额外发现并按验收标准修掉**：`src/app/api/staff/work-orders/[woId]/accept/route.ts` 的补位 SQL 用 `now()`（数据库会话时区 +08）与 Prisma 按 UTC 读写的 `plan_time` 比较/赋值，导致接单后计划时间会偏 8 小时。改为 `(now() AT TIME ZONE 'UTC')`，行为与注释一致：仅当计划时间为空或已过期时，顺延到 UTC 的 now + 2 小时。
  - 修复前证据：库中时间 23:22:57（会话本地）被 Prisma 读成 23:22:57Z，与本机 now 13:23Z 相差 8 小时。
  - 环境：PostgreSQL `TimeZone = Asia/Shanghai`，`plan_time` 列为 timestamp（无时区）。

**怎么验**

```
D-3 买低库存商品: 0 success
D-3 自动工单 planTime: 2026-12-14T15:24:25.749Z | 约 now+2h: true      （本机 now ≈ 13:24Z）
D-3 超时扫描后状态: 3 (应为 3)                                        （手工置 plan_time 为过去，GET 座位图触发 sweep）
D-3 补位接单: 0 状态=1 planTime≈now+2h: true                          （员工 accept）
```

- 自动工单有了 `plan_time`，`markOverdueWorkOrders` 可以命中（0/1 → 3）；
- 员工 `accept` 仍可接 0 与 3，接单后 `wo_status=1` 且计划时间顺延到 now+2h（UTC 口径正确）；
- `markOverdueWorkOrders` 对尚在未来的工单不误标（验证：新建工单 plan=15:23Z、本机 now=13:23Z，触发 sweep 后仍为 0）。

---

## 文档影响

- 交付包预期：D-1 / D-2 / D-3 均不影响三份课程文档，本轮确认一致。
- 仓库内部 `docs/01-业务规则实现.md` 新增一行说明「结算周期以 UTC 零点写入 date 列，票房统计仍按本地日界」；`README`、`docs/02`、`docs/03` 无改动。
- `CHANGE_REPORT_HARDENING.md`（第 1 轮）仍保留在仓库，本轮说明见本文件。

## 回归结果

| 命令 | 结果 |
| --- | --- |
| `pnpm check` | 通过 |
| `pnpm test` | 54 项通过 |
| `pnpm build` | 通过 |
| `node scripts/smoke.mjs` | 27 / 27 |
| `node scripts/acceptance.mjs` | 59 / 59 |
| `node scripts/concurrency.mjs` | 5 / 5 |
| `pnpm check:data` | 21 / 21 |

本轮总改动 < 50 行（未含本说明）；无新依赖、无新接口、无新迁移。

## 数据重建说明

- 本轮验证多次 `pnpm db:seed`，当前演示库为刚重灌状态；历史偏移结算单已清除。
- 重建命令：`pnpm db:seed`（清空业务表）或 `pnpm db:reset`（重新迁移）+ `pnpm db:seed`。
