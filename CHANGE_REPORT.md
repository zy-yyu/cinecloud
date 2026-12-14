# CHANGE_REPORT —— 09 变更交付包实施记录

> 变更基线：智影云 CineCloud（`F:\Project\cinecloud`），变更包 01–04 全部实施。
> 完成日期：2026-12-14。

## 1. 改动文件清单

### 新增

| 文件 | 说明 |
| --- | --- |
| `prisma/migrations/20261214140000_review_unique/migration.sql` | 评价唯一索引迁移（由 `prisma migrate diff` 生成 SQL） |
| `prisma/migrations/migration_lock.toml` | 迁移锁文件（provider = postgresql） |
| `src/lib/rules/review.ts` | 评分校验、内容规整、昵称脱敏、平均分纯函数 |
| `src/lib/rules/review.test.ts` | 9 条单元测试（评分范围 / 内容长度 / 脱敏 / 平均分） |
| `src/app/api/member/reviews/route.ts` | `POST /api/member/reviews` 提交评价 |
| `src/app/api/films/[filmId]/reviews/route.ts` | `GET /api/films/{filmId}/reviews` 公开评价列表 |
| `CHANGE_REPORT.md` | 本文件 |

### 修改

| 文件 | 改动 |
| --- | --- |
| `prisma/schema.prisma` | `Review` 增加 `@@unique([orderNo, memberId], name: "uk_review_order_member")` |
| `prisma/seed.ts` | 末尾追加「今天至少 2 场未开场」兜底（含场次座位）；补 2 条评价样例 |
| `src/components/ui.tsx` | 新增 `RateStars`（只读星级 + 可点击评分，无新依赖） |
| `src/app/audience/films/[filmId]/client.tsx` | 新增「观众评价」区：平均分、条数、列表、查看全部、空态 |
| `src/app/audience/orders/client.tsx` | 已核验订单「去评价」按钮 + 评价弹窗（星级/服务星级/内容），提交后变「已评价」 |
| `src/app/api/orders/route.ts` | 列表增量返回 `verified`、`hasReview` 两个布尔字段（不改既有字段） |
| `scripts/acceptance.mjs` | 新增 T46–T55 评价用例；并入原临时脚本断言（T67 观众无权取消场次、T68 消息未读）；历史用例编号顺延 T57–T69 |
| `.gitignore` | 增加 `/_*.mjs`、`/_*.ts`，防止临时脚本再入库 |
| `docs/02-接口清单.md` | 重新生成：95 个方法 / 88 个路由文件（新增 2 个评价接口） |
| `docs/03-验收对照.md` | 补 T46–T69 行，更新断言与单测计数（59 / 48） |

### 删除

| 文件 | 原因 |
| --- | --- |
| `_cancel-test.mjs` | 断言已合并进 acceptance（T57 取消场次、T67 观众无权取消） |
| `_msg-test.mjs` | 断言已合并进 acceptance（T68 未读与全部已读） |

## 2. 关键决策

1. **audit_status 写入即 1**：当前没有审核界面，写 0 会让评价永久不可见。字段保留，将来接入人工审核时把写入值改为读系统参数即可。
2. **唯一约束带 memberId**：同一订单只允许一个观众评价；虽然订单本身归属唯一，但带上 memberId 能在数据库层防止「伪造订单号给他人评价」的越权写入，也便于并发兜底时定位。
3. **GET 评价列表公开**：评价是面向购票用户的公开内容，返回体只含脱敏昵称、评分、内容、时间，不含手机号、订单号、会员 ID，因此不需要令牌。
4. **评分与脱敏做成纯函数**：便于单测覆盖边界（0/6、小数、非数字、空昵称、单字昵称），接口只做编排。
5. **并发兜底**：先查重再写入，同时捕获 Prisma `P2002` 唯一冲突并转成 400「该订单已评价」，避免并发时抛出 500。

## 3. 自测输出

| 命令 | 结果 |
| --- | --- |
| `pnpm check`（typegen + eslint + tsc） | 通过 |
| `pnpm test` | 48 项通过（新增 review 9 项） |
| `pnpm build` | 通过 |
| `node scripts/smoke.mjs` | 27 / 27 |
| `node scripts/acceptance.mjs` | **59 / 59**（含 T46–T55 评价用例） |
| `node scripts/concurrency.mjs` | 5 / 5 |
| `npx tsx scripts/check-data.ts` | 18 / 18 数据一致性通过 |

评价用例实测摘要：

```
✓ T46 未核验订单提交评价被拒绝 — 观影完成后才能评价
✓ T47 已核验订单提交评价成功 — reviewId=11
✓ T48 同一订单重复评价被拒绝 — 该订单已评价
✓ T49 不存在/他人订单返回 404 — 订单不存在
✓ T50 评分越界被拒绝 — 评分范围为 1 到 5
✓ T51 评价内容超过 500 字被拒绝 — 评价内容不超过 500 字
✓ T52 匿名读取评价与平均分 — 平均 5 分
✓ T53 无评价影片返回 count 0
✓ T54 昵称脱敏 — 影***
✓ T55 并发提交同一订单只成功一次 — 成功 1 / 拒绝 1
```

页面走查：影片详情页显示「观众评价 5.0 分 · 1 条评价」与星级列表；订单页已核验订单出现「去评价」，弹窗含影片评分、服务评分、内容输入，提交后按钮变「已评价」。

种子兜底：在 22:00 之后执行 `pnpm db:seed`，当天仍有 2 场未开场场次，且均生成场次座位，可正常选座下单。

## 4. 与规格不一致 / 需要说明的地方

1. **迁移文件与 db push 并存**：仓库此前一直用 `prisma db push` 同步结构，没有 migrations 基线。本次用官方 CLI 生成增量 SQL 落到 `prisma/migrations/20261214140000_review_unique/`；本地与 CI 仍以 `db push` 为准（CI 空库不需要 `--accept-data-loss`，本地已有数据时该参数用于建立唯一索引）。若后续切换到 `migrate deploy`，需要先补一份基线迁移，本次未做。
2. **影片详情页为客户端组件**：规格建议在服务端组件里查一次评价。当前页面是 `page.tsx`（Suspense）+ `client.tsx` 的既有结构，改为页面内请求 `GET /api/films/{filmId}/reviews`，减少服务端改造面；效果一致（首屏后再加载评价区）。
3. **验收编号**：仓库已有 T46–T69 区间的历史用例（取消场次、改价、工单闭环等）。为与 04 文档的 T46–T55 对齐，评价用例占用 T46–T55，历史用例顺延为 T57–T69，`docs/03` 已逐行标注。
4. **未实现 AC10 的退差价部分**：按 01 文档「不做的事」，本次只补评价，退票/改签沿用现有能力。
5. **未做后台审核界面**：按 01 文档要求，audit_status 写 1，不做审核页。
