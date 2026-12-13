import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export type IntegrityCheck = {
  key: string;
  label: string;
  /** 出现这些情况说明数据有问题 */
  count: number;
  samples: string[];
  hint: string;
};

/**
 * 数据一致性自检。
 *
 * 只查「结构上不该出现」的状态，不判断业务是否正确。
 * 每项都给样例，方便直接定位。
 */
export async function runIntegrityChecks(tenantId: string): Promise<IntegrityCheck[]> {
  const checks: IntegrityCheck[] = [];

  const stuckInstances = await prisma.$queryRaw<{ id: string; name: string }[]>(Prisma.sql`
    SELECT i.id, d.name
    FROM workflow_instances i
    JOIN workflow_definitions d ON d.id = i.definition_id
    WHERE i.tenant_id = ${tenantId}
      AND i.status = 'RUNNING'
      AND NOT EXISTS (
        SELECT 1 FROM workflow_tasks t
        WHERE t.instance_id = i.id AND t.status = 'PENDING'
      )
    LIMIT 5
  `);

  const stuckCount = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT count(*) AS count
    FROM workflow_instances i
    WHERE i.tenant_id = ${tenantId}
      AND i.status = 'RUNNING'
      AND NOT EXISTS (
        SELECT 1 FROM workflow_tasks t
        WHERE t.instance_id = i.id AND t.status = 'PENDING'
      )
  `);

  checks.push({
    key: "stuck-instances",
    label: "进行中但没有待办的流程",
    count: Number(stuckCount[0]?.count ?? 0),
    samples: stuckInstances.map((row) => `${row.name} · ${row.id}`),
    hint: "通常是流程定义改过节点、或审批人离职，需要人工撤销或转办",
  });

  const orphanTasks = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT count(*) AS count
    FROM workflow_tasks t
    JOIN workflow_instances i ON i.id = t.instance_id
    WHERE t.tenant_id = ${tenantId}
      AND t.status = 'PENDING'
      AND i.status <> 'RUNNING'
  `);

  const orphanTaskSamples = await prisma.$queryRaw<{ node_name: string; id: string }[]>(Prisma.sql`
    SELECT t.node_name, t.id
    FROM workflow_tasks t
    JOIN workflow_instances i ON i.id = t.instance_id
    WHERE t.tenant_id = ${tenantId}
      AND t.status = 'PENDING'
      AND i.status <> 'RUNNING'
    LIMIT 5
  `);

  checks.push({
    key: "orphan-tasks",
    label: "流程已结束但待办仍挂着",
    count: Number(orphanTasks[0]?.count ?? 0),
    samples: orphanTaskSamples.map((row) => `${row.node_name} · ${row.id}`),
    hint: "会让人在待办列表里看到已办结的单子",
  });

  const noRoleUsers = await prisma.user.count({
    where: { tenantId, status: "ACTIVE", roles: { none: {} } },
  });
  const noRoleSamples = await prisma.user.findMany({
    where: { tenantId, status: "ACTIVE", roles: { none: {} } },
    select: { name: true, email: true },
    take: 5,
  });

  checks.push({
    key: "users-without-role",
    label: "在职但没有角色的账号",
    count: noRoleUsers,
    samples: noRoleSamples.map((user) => `${user.name} · ${user.email}`),
    hint: "没有角色就没有权限，登录后只能看到工作台",
  });

  const brokenItems = await prisma.$queryRaw<{ code: string; problem: string }[]>(Prisma.sql`
    SELECT s.code,
           CASE
             WHEN f.id IS NULL THEN '缺少表单定义'
             ELSE '缺少流程定义'
           END AS problem
    FROM service_items s
    LEFT JOIN form_definitions f ON f.tenant_id = s.tenant_id AND f.code = s.form_code
    LEFT JOIN workflow_definitions w ON w.tenant_id = s.tenant_id AND w.code = s.workflow_code
    WHERE s.tenant_id = ${tenantId} AND s.status = 'ACTIVE'
      AND (f.id IS NULL OR w.id IS NULL)
    LIMIT 5
  `);

  const brokenItemCount = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT count(*) AS count
    FROM service_items s
    LEFT JOIN form_definitions f ON f.tenant_id = s.tenant_id AND f.code = s.form_code
    LEFT JOIN workflow_definitions w ON w.tenant_id = s.tenant_id AND w.code = s.workflow_code
    WHERE s.tenant_id = ${tenantId} AND s.status = 'ACTIVE'
      AND (f.id IS NULL OR w.id IS NULL)
  `);

  checks.push({
    key: "broken-service-items",
    label: "事项引用了不存在的表单或流程",
    count: Number(brokenItemCount[0]?.count ?? 0),
    samples: brokenItems.map((row) => `${row.code} · ${row.problem}`),
    hint: "用户点进去会直接 404",
  });

  // 待办挂在已停用账号上：流程会一直卡住，没人能处理
  const disabledAssigneeCount = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT count(*) AS count
    FROM workflow_tasks t
    JOIN users u ON u.id = t.assignee_id
    WHERE t.tenant_id = ${tenantId}
      AND t.status = 'PENDING'
      AND u.status <> 'ACTIVE'
  `);

  const disabledAssigneeSamples = await prisma.$queryRaw<{ node_name: string; email: string }[]>(Prisma.sql`
    SELECT t.node_name, u.email
    FROM workflow_tasks t
    JOIN users u ON u.id = t.assignee_id
    WHERE t.tenant_id = ${tenantId}
      AND t.status = 'PENDING'
      AND u.status <> 'ACTIVE'
    LIMIT 5
  `);

  checks.push({
    key: "disabled-assignee",
    label: "待办挂在已停用的账号上",
    count: Number(disabledAssigneeCount[0]?.count ?? 0),
    samples: disabledAssigneeSamples.map((row) => `${row.node_name} · ${row.email}`),
    hint: "账号停用后待办没人能处理，流程会一直卡住；应转办或恢复账号",
  });

  return checks;
}
