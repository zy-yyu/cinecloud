# 智影云 · CineCloud

> 影院智能票务与运营管理系统。

智影云把**票务销售、排片场次、会员运营、门店与权限**收进一个系统：
业务规则用配置表达，改价格策略、改审批链、改表单都不用改代码。

## 当前状态

这个仓库是**基于 [云枢 NexBase](https://github.com/zy-yyu/nexbase) 底座搭起来的第一个业务项目**，
底座部分（多租户、RBAC、表单引擎、流程引擎、AI 问答、审计与运维）已就位，
影院业务模块按后续需求逐步落地。

| 部分 | 状态 |
|---|---|
| 底座能力 | ✅ 直接可用（登录、权限、表单、流程、审计、运维） |
| 站点品牌 | ✅ 已切换为「智影云 CineCloud」 |
| 影院业务模块 | ⏳ 按需求排期中 |

## 底座提供了什么

| 能力 | 说明 |
|---|---|
| 多租户与权限 | 租户隔离、角色与权限码、数据范围（本人/本部门/含下级/全部） |
| 表单引擎 | 15 种字段、联动校验、可视化设计器、导入导出 |
| 流程引擎 | 节点与条件分支、会签/或签/转办/撤回、流程图、流转日志 |
| 通知 | 站内信 + 邮件，按类型分别开关 |
| AI 问答 | 知识库检索作答，引用原文；检索不到就直说不知道 |
| 运维 | 健康检查、运行状态、数据自检、每日备份与恢复演练 |

## 快速开始

```bash
# 1. 准备 PostgreSQL，并复制环境变量
cp .env.example .env.local

# 2. 安装依赖、建表、灌入演示数据
pnpm install
pnpm db:migrate
pnpm db:seed

# 3. 启动
pnpm dev          # http://localhost:3000
```

演示账号见 `.env.example` 与登录页提示。

## 质检

```bash
pnpm check        # 路由类型 + ESLint + TypeScript
pnpm test         # 单元测试
pnpm build        # 生产构建
```

## 目录

```text
src/
  app/            页面与接口（App Router）
  components/     通用组件
  lib/            领域逻辑（auth / form / workflow / ai / stats …）
prisma/           数据模型、迁移与种子数据
scripts/          开发与运维脚本（含 e2e 套件）
docs/             项目文档
```

## 说明

- 底座的上游是 [云枢 NexBase](https://github.com/zy-yyu/nexbase)：底座修 bug 与加通用能力在那边做，本仓库只承载影院业务。
- 当前演示数据仍是底座自带的示例组织，影院业务的租户、角色与事项将随需求重写。
