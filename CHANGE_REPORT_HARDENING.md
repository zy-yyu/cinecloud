# CHANGE_REPORT_HARDENING —— 可选代码加固（End2.0）

> 输入：`End2.0/变更交付包_可选代码加固.md`（C-1 ~ C-5）。
> 结论：C-1 已做、C-2 已做、C-3 已做、C-4 已做、C-5 按建议跳过。
> 未修改三份课程文档；仓库内 README / docs 已同步，课程文档需按文末清单由文档侧更新。

## 总览

| 项 | 内容 | 状态 |
| --- | --- | --- |
| C-1 | 排片确认整批事务化 | 已做 |
| C-2 | 订单号 / 票号 / 手机号 / 用户名唯一约束 + P2002 兜底 | 已做 |
| C-3 | 同影城同周期结算单防重（预检 + 唯一约束） | 已做 |
| C-4 | 验证码返回开关 `DEMO_RETURN_CODE` | 已做 |
| C-5 | 退票/改签资金流水 | 跳过（按建议） |

改动文件：

- 新增：`prisma/migrations/20261214213000_business_keys_unique/migration.sql`
- 修改：`prisma/schema.prisma`、`src/app/api/merchant/schedule/confirm/route.ts`、`src/app/api/auth/register/route.ts`、`src/app/api/orders/route.ts`、`src/app/api/admin/settlements/generate/route.ts`、`src/app/api/auth/code/route.ts`、`src/app/audience/forgot/client.tsx`、`.env.example`、`README.md`、`docs/01-业务规则实现.md`、`docs/04-本地运行.md`、`scripts/smoke.mjs`、`scripts/acceptance.mjs`
- 未改：`prisma/migrations/0_init`、接口路径/方法/字段、UI 结构、依赖。

---

## C-1 排片确认原子化

**改了什么**

`src/app/api/merchant/schedule/confirm/route.ts`：把 `for (const slot of slots)` 整段移进同一个 `prisma.$transaction`（原来每个 slot 各开一个事务、冲突检查在事务外）。影厅、影片、版本、冲突查询与场次/座位/排片计划写入全部使用同一个 `tx`，任一 slot 抛错（包括冲突 409）整批回滚。返回结构仍是 `{ created: number[] }`。事务超时设 30 秒（5 个 slot 的座位批量写入留余量）。

**怎么验证**

```
C-1 冲突批: 409 1 号厅（IMAX） 在 10:30:00 与已有场次冲突
C-1 事务原子性: 通过（0 条落库）
C-1 正常批: 0 created=[4936,4937] 增量=2
```

- 批次 = 同影厅 10:00 与 10:30 两场（第二条与第一条冲突）→ 409，`biz_screening` 行数前后一致。
- 批次 = 10:00 与 14:00 两场无冲突 → 200，`created` 含两个场次号，行数 +2。
- 验收脚本 T39a（单场落库）/ T39（第二次冲突）仍通过。

---

## C-2 业务唯一约束

**改了什么**

- `prisma/schema.prisma`：`TicketOrder.orderNo`、`Ticket.ticketNo`、`Member.phone`、`SysUser.username` 增加 `@unique`（模型名与 `@@map` 表名未动）。
- 新迁移 `20261214213000_business_keys_unique`：只 `CREATE UNIQUE INDEX`，未改 `0_init`。
- `POST /api/auth/register`：事务调用挂 `.catch`，捕获 Prisma `P2002` → 409「该手机号已注册，请直接登录」。
- `POST /api/orders`：下单事务捕获 `P2002` → 400「下单人数较多，请重新提交」（不返回 500）。
- 加索引前在演示库执行重复值查询（order_no / ticket_no / member.phone / sys_user.username 均无重复）。

**怎么验证**

```
C-2 唯一索引: biz_order_order_no_key=true biz_ticket_ticket_no_key=true biz_member_phone_key=true sys_user_username_key=true biz_settlement_cinema_id_period_start_period_end_key=true
C-2 并发注册: 成功 1 / 409 9 / 库中 1 phone=13920289804
C-2 结论: 通过
```

- 10 个并发同手机号注册：1 成功、9 个 409、库中 1 个账号。
- `pnpm check:data` 21 项、`scripts/smoke.mjs` 27 项、`scripts/acceptance.mjs` 59 项均通过；seed 可重复执行。

---

## C-3 结算单同周期防重

**改了什么（二选一：选了「C-2 迁移里一并加唯一约束 + 生成前预检」）**

- schema：`Settlement` 增加 `@@unique([cinemaId, periodStart, periodEnd])`，随 C-2 同一迁移建索引。
- `POST /api/admin/settlements/generate`：生成前查询同影城同周期结算单（按 date 列的 ISO 日期比较），存在则 400 并给出已存在单号；写入事务捕获 `P2002`（并发）同样转 400。
- 周期列是 `@db.Date`，比较用 `toISOString().slice(0, 10)` 规避本机时区与数据库 date 的差异；未改变原有存储逻辑。

**测试脚本配套**：`scripts/smoke.mjs` 用 2026-01-01~06-30、`scripts/acceptance.mjs` 用 2026-07-01~12-31，避免两个套件在同一个库里互相触发「同周期重复」。脚本数量与断言未增减。

**怎么验证**

```
C-3 首次: 0 success | 二次: 400 智影国际影城 · 中心店 在 2025-01-01 至 2025-06-30 已生成结算单（#239），不能重复生成
C-3 结论: 通过
```

- 第一次生成成功，第二次 400 且 `biz_settlement` 行数不变。
- 不同周期正常生成；T40/T40b/T41 仍通过。

---

## C-4 验证码演示开关

**改了什么**

- `src/app/api/auth/code/route.ts`：`DEMO_RETURN_CODE` 默认开启（未配置 / `1` 时行为与原来一致）；值为 `0/false/off/no` 时响应只返回 `{ expiresIn, note }`，不含 `code`。
- `src/app/audience/forgot/client.tsx`：响应没有 `code` 时提示改为「验证码已发送，请查收短信（5 分钟内有效）」，不再显示 `undefined`。
- `.env.example` 新增 `DEMO_RETURN_CODE="1"` 及注释；`README.md` 与 `docs/04-本地运行.md` 写明开关。
- 数据库中的验证码仍照常写入，重置密码链路不依赖响应返回。

**怎么验证**（另起 3211 端口，`DEMO_RETURN_CODE=0`）

```
C-4 默认开关: 0 含 code: true expiresIn: 300
C-4 开关关闭: 0 含 code: false keys: expiresIn,note note: 验证码已发送，请查收短信（演示环境可关闭 DEMO_RETURN_CODE 开关排查）
C-4 用数据库验证码重置: 0 success
C-4 重置后登录: 成功
```

---

## C-5 跳过说明

按交付包建议不做。退票/改签只在业务状态与座位/票上变化，非储值渠道没有资金流水；这是演示环境的已知简化，硬做会牵动接口、表结构与多段文档。已确认未引入任何退差/资金流水的半成品代码。

---

## 数据库迁移与空库验证

- 新迁移：`prisma/migrations/20261214213000_business_keys_unique/migration.sql`（5 个 `CREATE UNIQUE INDEX`，由 `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` 生成）。
- 空库（`cinecloud_verify2`）：

```
Applying migration `0_init`
Applying migration `20261214213000_business_keys_unique`
All migrations have been successfully applied.
The seed command has been executed.
数据一致性检查通过
```

- 验证后已删除该临时库。
- 本地开发库为建索引清理过 1 条历史重复结算单（#236，连同明细）；这是既有验收脚本重复生成留下的旧数据，不是代码行为。

---

## 回归结果

| 命令 | 结果 |
| --- | --- |
| `pnpm check` | 通过 |
| `pnpm test` | 54 项通过 |
| `pnpm build` | 通过 |
| `node scripts/smoke.mjs` | 27 / 27 |
| `node scripts/acceptance.mjs` | 59 / 59 |
| `node scripts/concurrency.mjs` | 5 / 5（200 并发抢 50 座，成功恰为 50） |
| `pnpm check:data` | 21 / 21 |
| 空库迁移 + seed + check-data | 通过 |

未引入新依赖、未修改接口契约、未改动 UI 结构文案、未升级依赖。

---

## 文档同步清单（回传文档侧）

- **C-1** 已做：需求 表3-8（UC-M03）扩展流 2a、需求 图3-12 侧分支、设计 5.2 第（6）段、设计 图5-9 两处标注 —— 现写作「前序场次已写入 / 已落库的前序场次保留」，改为整批原子、冲突整批回滚。
- **C-2** 已做：设计 表3-2 最后一行（现「未额外建唯一索引」）；需求 表4-1 order_no、ticket_no 约束列（现「业务编号（未建唯一索引）」）；需求 表4-2 phone 约束列（现「—（注册时按手机号判重）」）；需求 UC-A01 扩展流 2a；大作业报告 2.6 节「业务编号的唯一性」段 —— 四个字段已有数据库唯一索引，注册/下单捕获 P2002 返回 409 / 400。
- **C-3** 已做（选了加唯一约束 + 预检）：需求 表3-10（UC-P02）；设计 结算单状态图注（「按新口径重算时另行生成新的结算单」）；设计 表3-2（新增 `biz_settlement(cinema_id, period_start, period_end)` 唯一索引）—— 同影城同周期只能生成一张，重复生成返回 400。
- **C-4** 已做：需求 表3-2（UC-A01）参与者「演示环境由接口直接返回验证码」→ 补充：由 `DEMO_RETURN_CODE` 开关控制，默认返回，正式环境可关闭。
- **C-5** 未做（按建议跳过），文档中现有「已知简化」说明无需改动。

## 打包

- 源码以「未清理 / 已清理」两种口径重新打包，见 `End2.0/` 下同名 zip（旧包已备份到 `End/_backup/`）。
- 已清理口径：删除 `README.md`、`AGENTS.md`、`CHANGE_REPORT*.md`、`docs/`，zip 根目录仍为 `cinecloud/`。
