# 智影云 · CineCloud

> 影院智能票务与运营管理系统：观众自助购票 → 电子票 → 闸机核验 → 退改签 → 会员营销 → 卖品 → 排片销控 → 分账结算 → 员工工单。

## 四端

| 端 | 入口 | 形态 | 能做什么 |
| --- | --- | --- | --- |
| 观众端 | `/` → 观众端 | 移动 H5（390px） | 影讯、选座、下单支付、电子票、退改签、会员积分与优惠券 |
| 影院运营端 | `/` → 影院运营端 | PC Web | 销控看板、智能排片、退改签监控、定价系数 |
| 平台总后台 | `/` → 平台总后台 | PC Web | 票房分析、分账结算、影城审核、业务参数 |
| 员工端 | `/` → 员工端 | 移动 H5 | 工单接单与提交、薪资与考勤 |

## 截图

| 四端入口 | 观众端（H5） |
| --- | --- |
| ![四端入口](docs/assets/entry.png) | ![观众端](docs/assets/audience.png) |

| 影院运营端 | 平台后台 |
| --- | --- |
| ![运营端](docs/assets/merchant.png) | ![平台后台](docs/assets/admin.png) |

## 技术栈

Next.js 16（App Router）+ React 19 + TypeScript + Tailwind CSS 4 + PostgreSQL + Prisma 7。

## 本地运行

```bash
# 1. 建库（PostgreSQL 14+）
createdb cinecloud

# 2. 环境变量
cp .env.example .env           # 修改 DATABASE_URL（Prisma CLI 与 Next 都读根目录 .env）

# 3. 安装依赖、建表、灌入演示数据
pnpm install
pnpm db:migrate                # 执行 prisma/migrations 建 49 张表（不使用 db push）
pnpm db:seed                   # 演示数据：2 家影城、20+ 场次、150 笔订单…

# 4. 启动
pnpm dev                       # http://localhost:3000
```

演示账号（登录页可一键填入）：

| 端 | 账号 | 密码 |
| --- | --- | --- |
| 观众 | `audience` | `Audience@123` |
| 运营 | `merchant` | `Merchant@123` |
| 员工 | `staff` | `Staff@123` |
| 管理员 | `admin` | `Admin@123` |

会员手机号：`13800000001`（储值卡）、`13800000002`（金卡），用于观众端会员、积分与优惠券演示。

### 验收清单

```bash
pnpm db:seed                  # 已有数据可重复执行，会清空重建
pnpm check:data               # 期望输出「数据一致性检查通过」（21 项）
```

打开 http://localhost:3000 ，四端入口都能进；观众端能完成「选座 → 支付 → 电子票」即算跑通。

## 质检

```bash
pnpm verify         # 改完代码先跑这条：check + test + 数据一致性，全绿再提交
pnpm check          # 路由类型 + ESLint + TypeScript
pnpm test           # 业务规则单元测试（定价 / 退改签 / 分账 / 票码，54 项）
pnpm build          # 生产构建

# 起服务后
node scripts/smoke.mjs        # 四端接口冒烟（27 项）
node scripts/concurrency.mjs  # 200 并发抢 50 座
node scripts/shots.mjs        # 截图到 _shots/
node scripts/a11y.mjs         # 无障碍基础检查（需要本机 Chrome/Edge）
node scripts/perf.mjs         # 首屏性能基线（load ≤ 3s、传输 ≤ 1.8MB）
pnpm audit --prod --registry=https://registry.npmjs.org   # 依赖漏洞审计
pnpm exec tsx scripts/sweep-locks.ts    # 释放过期锁座（可挂定时任务）
pnpm exec tsx scripts/verify-sweep.ts   # 自检：过期锁是否被释放
```

## 文档

- [业务规则实现](docs/01-业务规则实现.md) · [接口清单](docs/02-接口清单.md) · [验收对照](docs/03-验收对照.md) · [本地运行](docs/04-本地运行.md) · [运营手册](docs/05-运营手册.md)

## 目录

```text
prisma/
  schema.prisma      49 张表（影城、场次、订单、票、会员、卖品、结算、员工、RBAC）
  seed.ts            演示数据（场次相对当前时间生成）
src/
  app/
    page.tsx         四端入口
    audience/        观众端（H5）
    merchant/        运营端（PC）
    admin/           平台后台（PC）
    staff/           员工端（H5）
    api/             95 个接口方法
  lib/
    api/             统一响应体、令牌、请求解析
    rules/           定价、退改签、票码、分账等纯函数
docs/                业务规则、接口与验收说明
scripts/             smoke / acceptance / concurrency / check-data / shots
```

## 关键约定

- 统一响应 `{code, message, data}`，`code !== 0` 即业务失败。
- 鉴权用请求头 `X-Token`；观众与员工接口只认令牌里的用户 ID。
- 演示环境找回密码验证码直接返回在响应里；`.env` 设 `DEMO_RETURN_CODE="0"` 可关闭（正式环境建议关闭）。
- 金额一律服务端计算，单位为元、两位小数；时间格式 `yyyy-MM-dd HH:mm:ss`。
- 座位、库存、积分、工单、核验全部用「带条件的 UPDATE + 影响行数判定」，不先查再改。
- 业务规则抽成 `src/lib/rules` 下的纯函数（定价、退改签、票码、分账、评价），可脱离数据库单测，rules 目录行覆盖率 100%。
