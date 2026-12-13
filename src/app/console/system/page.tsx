import { PageHeader } from "@/components/console/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "系统管理",
};

async function SystemOverview() {
  const session = await requirePermission("system");

  const [services, forms, workflows, users, knowledge] = await Promise.all([
    prisma.serviceItem.count({ where: { tenantId: session.tenant.id } }),
    prisma.formDefinition.count({ where: { tenantId: session.tenant.id } }),
    prisma.workflowDefinition.count({ where: { tenantId: session.tenant.id } }),
    prisma.user.count({ where: { tenantId: session.tenant.id } }),
    prisma.knowledgeDocument.count({ where: { tenantId: session.tenant.id } }),
  ]);

  const cards = [
    {
      href: "/console/system/service-items",
      title: "事项管理",
      desc: "把表单与流程绑定成一个可办理的事项，配置后立即出现在办事大厅。",
      stat: `${services} 个事项`,
      ready: true,
    },
    {
      href: "/console/system/users",
      title: "用户管理",
      desc: "新增账号、分配角色、停用离职人员。",
      stat: `${users} 个账号`,
      ready: true,
    },
    {
      href: "/console/system/roles",
      title: "角色权限",
      desc: "定义角色与权限码，控制每个角色能看到哪些菜单。",
      stat: `${forms} 张表单 · ${workflows} 条流程`,
      ready: true,
    },
    {
      href: "/console/system/departments",
      title: "部门管理",
      desc: "维护组织架构，决定「本部门」数据范围能看到哪些成员的数据。",
      stat: "支持多级部门",
      ready: true,
    },
    {
      href: "/console/system/workflows",
      title: "流程设计",
      desc: "用节点与连线配置审批链，条件分支与处理人都在界面上定。",
      stat: `${workflows} 条流程`,
      ready: true,
    },
    {
      href: "/console/system/dictionaries",
      title: "数据字典",
      desc: "把请假类型、经费科目这类选项集中维护，多个表单复用同一份，改一处全生效。",
      stat: "表单选项复用",
      ready: true,
    },
    {
      href: "/console/system/knowledge",
      title: "知识库",
      desc: "贴入制度原文，助手按段落引用作答；检索不到时它直说不知道。",
      stat: `${knowledge} 篇文档`,
      ready: true,
    },
    {
      href: "/console/system/import-config",
      title: "配置搬迁",
      desc: "导出整个租户的配置包，或把另一套环境的组织与流程导入进来。",
      stat: "只补不覆盖",
      ready: true,
    },
    {
      href: "/console/system/health",
      title: "运行状态",
      desc: "进程时长、内存、数据库延迟、邮件与定时任务是否就绪，一眼看清。",
      stat: "实时读取",
      ready: true,
    },
    {
      href: "/console/system/integrity",
      title: "数据自检",
      desc: "查进行中却没待办的流程、已结束还挂着的待办、没角色的账号、引用失效的事项。",
      stat: "实时查询",
      ready: true,
    },
    {
      href: "/console/system/audit",
      title: "审计日志",
      desc: "查询登录、权限变更、审批与配置操作，定位问题时看这里。",
      stat: "最近 100 条",
      ready: true,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="系统管理"
        description={`当前租户：${session.tenant.name}（${session.tenant.code}）`}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) =>
          card.ready ? (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col rounded-xl border border-line bg-background p-5 transition-colors hover:border-brand/40"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold group-hover:text-brand">{card.title}</h2>
                <span className="text-xs text-muted">{card.stat}</span>
              </div>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted">{card.desc}</p>
              <span className="mt-3 text-xs text-brand">进入 →</span>
            </Link>
          ) : (
            <div
              key={card.href}
              className="flex flex-col rounded-xl border border-dashed border-line bg-surface/40 p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-muted">{card.title}</h2>
                <span className="rounded-full bg-line/60 px-2 py-0.5 text-[10px] text-muted">规划中</span>
              </div>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted">{card.desc}</p>
            </div>
          ),
        )}
      </div>

      <div className="rounded-xl border border-line bg-surface/50 p-5 text-sm leading-6 text-muted">
        <p className="font-medium text-foreground">底座的可配置能力</p>
        <p className="mt-1">
          事项由「表单 + 流程」组成。先在表单管理里配好表单，流程定义随种子数据提供；两者绑定后即成为一个可办理事项，
          无需改代码或重新部署。
        </p>
      </div>
    </div>
  );
}

export default function SystemPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted">加载中…</div>}>
      <SystemOverview />
    </Suspense>
  );
}
