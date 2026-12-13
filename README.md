# 智影云 · CineCloud

> 影院智能票务与运营管理系统。

智影云把**票务销售、排片场次、会员运营、门店与权限**收进一个系统：
业务规则用配置表达，改价格策略、改审批链、改表单都不用改代码。

## 当前状态

仓库刚初始化，业务模块按需求逐步落地。

| 部分 | 状态 |
|---|---|
| 站点品牌 | ✅ 已就位 |
| 平台基础能力 | ✅ 登录、权限、组织、表单、流程、审计、运维 |
| 影院业务模块 | ⏳ 按需求排期中 |

> 仓库里的演示数据是通用示例（组织、账号与几张示例表单），用于先把系统跑通；
> 影院业务的事项、字段与审批链会在需求确定后重写。

## 快速开始

```bash
# 1. 准备 PostgreSQL，复制环境变量
cp .env.example .env.local

# 2. 安装依赖、建表、灌入演示数据
pnpm install
pnpm db:migrate
pnpm db:seed

# 3) 启动
pnpm dev          # http://localhost:3000
```

演示账号见登录页提示。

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
scripts/          开发与测试脚本
docs/             项目文档（随需求补充）
```
