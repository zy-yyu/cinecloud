# 工具链调研（前置，未绑定选题）

调研时间：2026-12-05　范围：GitHub 公开仓库，按 star 与维护活跃度初筛。

## 一、候选池

| 类别 | 候选 | 用途 | 许可 |
|---|---|---|---|
| 后台骨架 | Kiranism/next-shadcn-dashboard-starter (7.3k) | Next.js 16 + shadcn/ui + TS 的 admin 模板，直接作为底座前端起点 | MIT |
| 后台骨架 | arhamkhnz/next-shadcn-admin-dashboard (3.4k) | 同类备选，更轻 | MIT |
| 流程引擎 | Activiti/Activiti (10.6k) | 若走 Java 栈，BPMN 事实标准 | Apache-2.0 |
| 流程引擎 | paed01/bpmn-engine (977) | 若走 Node 栈，纯 JS 的 BPMN 2.0 执行引擎 | MIT |
| 流程建模 | bpmn-js（待核） | 浏览器端流程设计器，与上面二选一配套 | 待核 |
| RAG | truefoundry/cognita (4.4k) | 模块化 RAG 应用框架，可拆开用其中检索层 | Apache-2.0 |
| RAG 备选 | Dify / RAGFlow（待核） | 开箱即用的知识库平台，适合快速演示 | 待核 |
| MCP | appcypher/awesome-mcp-servers (5.9k) | MCP 服务器索引，按需挑数据库/浏览器/文档类 | — |
| MCP | executeautomation/mcp-playwright (5.7k) | 端到端 UI 自动化，接进开发流程做回归 | MIT |
| MCP | hangwin/mcp-chrome (12.6k) | 复用本机登录态操作浏览器，做演示与数据采集 | MIT |

## 二、结论

1. **底座前端不必从零写**：next-shadcn-dashboard-starter 已经是 Next.js 16 + shadcn/ui + TS，改造成本远低于自建。
2. **流程引擎分栈选**：TS 栈用 paed01/bpmn-engine + bpmn-js；Java 栈用 Activiti。二者不要混。
3. **RAG 不要直接套平台**：Dify/RAGFlow 演示快但二次开发受限，建议只借鉴其切分与检索策略，自己实现检索层，答辩时讲得清楚。
4. **MCP 用于开发提效而非产品运行时**：产品交付物里不应依赖 MCP；它属于我的工作流工具。
5. 仍未定：Docker 未安装（部署阶段需要）；ORM、鉴权、向量库、图表库待选题与栈确定后再定，避免过度设计。

## 三、待你决策

- 选题：A 云枢底座 / B 灵犀 AIGC / C 智检 / D 碳迹 / E 智巡 / F 职途
- 技术栈：Next.js 全栈 / Spring Boot + Vue3 / FastAPI + Vue3
- 用途：互联网+·挑战杯·大创 / 软件杯 / 计算机设计大赛 / 课设毕设 / 求职作品集
