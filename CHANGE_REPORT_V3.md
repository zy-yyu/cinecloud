# CHANGE_REPORT_V3 —— 可交付性修复记录

> 变更包：11_变更交付包_v3。01/02 为阻断级问题，均已修复并在**全新空库**上验证。
> 环境：Windows 11 + Node 24 + pnpm 10，PostgreSQL 14+（本机 127.0.0.1:5432）。

## 总览

| 编号 | 变更 | 结论 | 证据 |
| --- | --- | --- | --- |
| 01 | 初始迁移基线 | **ACCEPT**（路线 A） | 空库 `migrate deploy` → `db:seed` → `check:data` 全绿，输出见下 |
| 02 | README 准确性 | **ACCEPT** | 命令改为 `pnpm db:migrate`；49 张表；四账号 + 会员手机号；验收清单 |
| 03 | 一键自检入口 | **ACCEPT** | `pnpm verify` = check + test + check:data，README 已写入 |
| 04 | README 截图 | **ACCEPT** | 四张截图重拍为 2x：2880×1920 / 780×1688 / 2880×1800 |

## 01 空库验证（必填）

使用的数据库：

```text
CREATE DATABASE cinecloud_verify;   -- 通过 Node pg 执行，等价于 createdb cinecloud_verify
DATABASE_URL="postgresql://nexbase:nexbase@127.0.0.1:5432/cinecloud_verify?schema=public"
```

执行的命令与结果：

```bash
$ pnpm exec prisma migrate deploy
Prisma schema loaded from prisma\schema.prisma.
Datasource "db": PostgreSQL database "cinecloud_verify", schema "public" at "127.0.0.1:5432"

1 migration found in prisma/migrations

Applying migration `0_init`

The following migration(s) have been applied:
migrations/
  └─ 0_init/
    └─ migration.sql

All migrations have been successfully applied.
```

```bash
$ pnpm db:seed
...
  screenings: 21,
  screeningSeats: 1476,
  orders: 150,
  tickets: 300,
  members: 2,
  users: 4
}
The seed command has been executed.
```

```bash
$ pnpm check:data
  ✓ 已退款订单没有退票单
  ✓ 改签单原订单状态不是已改签
  ✓ 核验日志与票状态不一致
  ✓ 最新改价记录与场次现价不一致
  ✓ 库存流水结存与商品库存不一致
  ✓ 已过期卖品订单未退款
数据一致性检查通过
```

选定的路线：**A（迁移基线）**

- 用 `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` 生成 `prisma/migrations/0_init/migration.sql`（773 行，含 49 张表、外键与评价唯一索引 `biz_review_order_no_member_id_key`）。
- 已删除旧的 `20261214140000_review_unique` 目录（其内容已并入基线，残留会重复建索引）。
- `migration_lock.toml` 保留，provider = postgresql。
- **CI 同步改为 `pnpm db:migrate`**（原先 `prisma db push`），每次 CI 都在全新 Postgres 上执行基线迁移，持续验证这条路可用。
- `package.json` 的 `db:migrate` 已存在（`prisma migrate deploy`），无需新增脚本；README 中不再出现 `db:push`。

## 02 README 改动

改动前（本地运行）：

```bash
cp .env.example .env.local     # 修改 DATABASE_URL
pnpm install
pnpm db:push                   # 按 schema 建 43 张表
pnpm db:seed
```

改动后：

```bash
cp .env.example .env           # 修改 DATABASE_URL（Prisma CLI 与 Next 都读根目录 .env）
pnpm install
pnpm db:migrate                # 执行 prisma/migrations 建 49 张表（不使用 db push）
pnpm db:seed                   # 演示数据：2 家影城、20+ 场次、150 笔订单…
```

同批修正：

- 环境变量从 `.env.local` 改为 `.env`：Prisma CLI 通过 `dotenv` 只读 `.env`，只建 `.env.local` 会导致 `db:migrate` 拿不到 `DATABASE_URL`（这是比 v3 清单更靠前的卡点）。
- 「43 张表」两处 → **49 张表**（README 目录段、`prisma/schema.prisma` 首行注释）。
- 接口数「56 个」→ **95 个接口方法**（实际路由统计）。
- 演示账号保留四个（audience / merchant / staff / admin），新增会员手机号说明：`13800000001`（储值卡）、`13800000002`（金卡）。
- 新增「验收清单」：`pnpm db:seed` → `pnpm check:data`（18 项）→ 打开 `http://localhost:3000` 四端可进、观众端能选座支付出票。
- 质检段补充 `pnpm verify` 与单测数量（54 项）。
- `docs/04-本地运行.md` 同步为 `db:migrate` + 49 张表 + `.env`。

## 03 一键自检

`package.json` 新增：

```json
"verify": "pnpm check && pnpm test && pnpm check:data"
```

实测：

```bash
$ pnpm verify
Tests  54 passed (54)
数据一致性检查通过
```

README「质检」首行已写：改完代码先跑 `pnpm verify`，全绿再提交。

## 04 README 截图

用 `scripts/shots.mjs`（`deviceScaleFactor: 2`）重拍并覆盖 `docs/assets/`：

| 文件 | 新尺寸 | 内容 |
| --- | --- | --- |
| docs/assets/entry.png | 2880×1920 | 四端入口 |
| docs/assets/audience.png | 780×1688 | 观众端首页（含即将上映/分类） |
| docs/assets/merchant.png | 2880×1800 | 运营端看板（含库存告警一键补货、分时下钻） |
| docs/assets/admin.png | 2880×1800 | 平台总后台首页 |

与原图像素比：entry 1280×760 → 2880×1920；audience 390×800 → 780×1688；merchant/admin 1280×800 → 2880×1800。

## 风险提示

- **现有开发库**：本机 `cinecloud` 开发库历史上用 `db push` 建表，没有 `_prisma_migrations` 记录；直接对它执行 `pnpm db:migrate` 会因表已存在而失败。这不影响交付（README 面向新库），但已有环境需要 `pnpm db:reset` 或重建库。本次验证全程使用独立库 `cinecloud_verify`，验证后已删除。
- **CI 变更**：CI 的建表步骤由 `db push` 改为 `db:migrate`，与 README 一致；本次推送后 CI 结果即空库迁移的持续证据。
- **回归**：本次未改动业务代码，仅迁移、文档、脚本与截图。回归结果：`pnpm check` 通过、`pnpm test` 54 项、`pnpm build` 通过、smoke 27/27、acceptance 59/59、concurrency 5/5、check-data 18/18。
