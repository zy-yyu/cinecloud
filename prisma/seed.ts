import "dotenv/config";
import { hashSync } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  DataScope,
  PermissionType,
  PrismaClient,
  TenantStatus,
  UserStatus,
} from "../src/generated/prisma/client";
import { chunkText } from "../src/lib/ai/chunker";

/**
 * 种子数据可通过环境变量定制：
 *   SEED_TENANT_CODE / SEED_TENANT_NAME   首个租户
 *   SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD  首个管理员
 *   SEED_MINIMAL=1   只建一个租户与一个管理员，不灌演示表单、流程、知识库
 */
const PRIMARY = {
  code: process.env.SEED_TENANT_CODE?.trim() || "demo",
  name: process.env.SEED_TENANT_NAME?.trim() || "智影云国际影城",
  adminEmail: process.env.SEED_ADMIN_EMAIL?.trim() || "admin@demo.edu",
  adminPassword: process.env.SEED_ADMIN_PASSWORD?.trim() || "Admin@123",
};
const MINIMAL = process.env.SEED_MINIMAL === "1";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL as string,
});
const prisma = new PrismaClient({ adapter });

type PermissionSpec = {
  code: string;
  name: string;
  path: string;
  sort: number;
  parent?: string;
};

const PERMISSIONS: PermissionSpec[] = [
  { code: "console", name: "工作台", path: "/console", sort: 1 },
  { code: "hall", name: "办事大厅", path: "/console/hall", sort: 2 },
  { code: "assistant", name: "智能助手", path: "/console/assistant", sort: 3 },
  { code: "workflow", name: "流程管理", path: "/console/workflow", sort: 3 },
  { code: "form", name: "表单管理", path: "/console/form", sort: 4 },
  { code: "system", name: "系统管理", path: "/console/system", sort: 9 },
  { code: "system.user", name: "用户管理", path: "/console/system/users", sort: 1, parent: "system" },
  { code: "system.role", name: "角色管理", path: "/console/system/roles", sort: 2, parent: "system" },
  { code: "system.audit", name: "审计日志", path: "/console/system/audit", sort: 3, parent: "system" },
];

const ALL = PERMISSIONS.map((p) => p.code);

type RoleSpec = {
  code: string;
  name: string;
  description: string;
  scope: (typeof DataScope)[keyof typeof DataScope];
  permissions: string[];
};

type UserSpec = {
  email: string;
  name: string;
  password: string;
  role: string;
  department?: string;
};

type TenantSpec = {
  code: string;
  name: string;
  departments: { code: string; name: string; parent?: string }[];
  roles: RoleSpec[];
  users: UserSpec[];
};

const TENANTS: TenantSpec[] = [
  {
    code: PRIMARY.code,
    name: PRIMARY.name,
    departments: [
      { code: "xxgc", name: "信息工程学院" },
      { code: "cs", name: "计算机科学系", parent: "xxgc" },
      { code: "jwc", name: "教务处" },
    ],
    roles: [
      {
        code: "platform_admin",
        name: "平台管理员",
        description: "管理租户、系统配置与审计",
        scope: DataScope.ALL,
        permissions: ALL,
      },
      {
        code: "tenant_admin",
        name: "租户管理员",
        description: "维护本单位的组织、角色与流程",
        scope: DataScope.ALL,
        permissions: ALL,
      },
      {
        code: "approver",
        name: "审批人",
        description: "处理待办审批，可查看本部门及下级数据",
        scope: DataScope.DEPARTMENT_AND_CHILDREN,
        permissions: ["console", "hall", "assistant", "workflow"],
      },
      {
        code: "staff",
        name: "教职工",
        description: "发起事项并查看本人办理记录",
        scope: DataScope.SELF,
        permissions: ["console", "hall", "assistant"],
      },
      {
        code: "student",
        name: "学生",
        description: "发起办事申请并查看进度",
        scope: DataScope.SELF,
        permissions: ["console", "hall", "assistant"],
      },
    ],
    users: MINIMAL
      ? [{ email: PRIMARY.adminEmail, name: "管理员", password: PRIMARY.adminPassword, role: "platform_admin" }]
      : [
          { email: PRIMARY.adminEmail, name: "平台管理员", password: PRIMARY.adminPassword, role: "platform_admin" },
          { email: "dean@demo.edu", name: "信息工程学院管理员", password: "Dean@123", role: "tenant_admin", department: "xxgc" },
          { email: "teacher@demo.edu", name: "张老师", password: "Teacher@123", role: "approver", department: "cs" },
          { email: "student@demo.edu", name: "李同学", password: "Student@123", role: "student", department: "cs" },
        ],
  },
  {
    code: "qinglan",
    name: "青岚职业学院",
    departments: [
      { code: "root", name: "校务办公室" },
      { code: "xs", name: "学生工作处", parent: "root" },
    ],
    roles: [
      {
        code: "tenant_admin",
        name: "租户管理员",
        description: "维护本单位的组织、角色与流程",
        scope: DataScope.ALL,
        permissions: ALL,
      },
      {
        code: "student",
        name: "学生",
        description: "发起办事申请并查看进度",
        scope: DataScope.SELF,
        permissions: ["console", "hall", "assistant"],
      },
    ],
    users: [
      { email: "admin@qinglan.edu", name: "青岚管理员", password: "Qinglan@123", role: "tenant_admin", department: "root" },
    ],
  },
];

async function seedPermissions() {
  const idByCode = new Map<string, string>();

  for (const spec of PERMISSIONS.filter((p) => !p.parent)) {
    const row = await prisma.permission.upsert({
      where: { code: spec.code },
      update: { name: spec.name, path: spec.path, sort: spec.sort, type: PermissionType.MENU },
      create: {
        code: spec.code,
        name: spec.name,
        path: spec.path,
        sort: spec.sort,
        type: PermissionType.MENU,
      },
    });
    idByCode.set(spec.code, row.id);
  }

  for (const spec of PERMISSIONS.filter((p) => p.parent)) {
    const parentId = idByCode.get(spec.parent as string);
    if (!parentId) throw new Error(`父级权限不存在: ${spec.parent}`);
    const row = await prisma.permission.upsert({
      where: { code: spec.code },
      update: { name: spec.name, path: spec.path, sort: spec.sort, parentId },
      create: {
        code: spec.code,
        name: spec.name,
        path: spec.path,
        sort: spec.sort,
        parentId,
        type: PermissionType.MENU,
      },
    });
    idByCode.set(spec.code, row.id);
  }

  return idByCode;
}

async function seedTenant(spec: TenantSpec, permissionIds: Map<string, string>) {
  const tenant = await prisma.tenant.upsert({
    where: { code: spec.code },
    update: { name: spec.name, status: TenantStatus.ACTIVE },
    create: { code: spec.code, name: spec.name, status: TenantStatus.ACTIVE },
  });

  const deptIds = new Map<string, string>();
  for (const dept of spec.departments.filter((d) => !d.parent)) {
    const row = await prisma.department.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: dept.code } },
      update: { name: dept.name },
      create: { tenantId: tenant.id, code: dept.code, name: dept.name },
    });
    deptIds.set(dept.code, row.id);
  }
  for (const dept of spec.departments.filter((d) => d.parent)) {
    const parentId = deptIds.get(dept.parent as string);
    if (!parentId) throw new Error(`父级部门不存在: ${dept.parent}`);
    const row = await prisma.department.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: dept.code } },
      update: { name: dept.name, parentId },
      create: { tenantId: tenant.id, code: dept.code, name: dept.name, parentId },
    });
    deptIds.set(dept.code, row.id);
  }

  const roleIds = new Map<string, string>();
  for (const role of spec.roles) {
    const row = await prisma.role.upsert({
      where: { tenantId_code: { tenantId: tenant.id, code: role.code } },
      update: { name: role.name, description: role.description, dataScope: role.scope },
      create: {
        tenantId: tenant.id,
        code: role.code,
        name: role.name,
        description: role.description,
        dataScope: role.scope,
      },
    });
    roleIds.set(role.code, row.id);

    // 只给"还没有任何权限"的角色做初始化。
    // 否则每次部署执行 seed 都会把管理员在界面上调整过的权限清空。
    const granted = await prisma.rolePermission.count({ where: { roleId: row.id } });
    if (granted === 0) {
      await prisma.rolePermission.createMany({
        data: role.permissions.map((code) => ({
          roleId: row.id,
          permissionId: permissionIds.get(code) as string,
        })),
        skipDuplicates: true,
      });
    }
  }

  for (const user of spec.users) {
    const roleId = roleIds.get(user.role);
    if (!roleId) throw new Error(`角色不存在: ${user.role}`);
    const row = await prisma.user.upsert({
      where: { tenantId_email: { tenantId: tenant.id, email: user.email } },
      update: {
        name: user.name,
        status: UserStatus.ACTIVE,
        departmentId: user.department ? deptIds.get(user.department) : null,
      },
      create: {
        tenantId: tenant.id,
        email: user.email,
        name: user.name,
        passwordHash: hashSync(user.password, 10),
        status: UserStatus.ACTIVE,
        departmentId: user.department ? deptIds.get(user.department) : null,
      },
    });
    await prisma.userRole.createMany({
      data: [{ userId: row.id, roleId }],
      skipDuplicates: true,
    });
  }

  return tenant.id;
}

const DEMO_FORMS = [
  {
    code: "certificate",
    name: "在读证明申请",
    description: "申请开具在读证明，支持自取或邮寄。",
    schema: {
      title: "在读证明申请",
      description: "填写后由院系与教务处审核，通常 3 个工作日内办结。",
      submitLabel: "提交申请",
      fields: [
        { id: "studentNo", type: "text", label: "学号", required: true, width: "half", placeholder: "例如 2023010101" },
        { id: "name", type: "text", label: "姓名", required: true, width: "half" },
        {
          id: "purpose",
          type: "select",
          label: "用途",
          required: true,
          options: [
            { label: "出国留学", value: "abroad" },
            { label: "实习", value: "intern" },
            { label: "考研", value: "postgrad" },
            { label: "其他", value: "other" },
          ],
        },
        { id: "copies", type: "number", label: "份数", required: true, width: "half", defaultValue: 1, rules: { min: 1, max: 5 } },
        { id: "needMail", type: "switch", label: "需要邮寄", width: "half" },
        {
          id: "address",
          type: "textarea",
          label: "收件地址",
          required: true,
          rows: 2,
          visibleWhen: { field: "needMail", equals: true },
          help: "仅在选择邮寄时填写。",
        },
        { id: "remark", type: "textarea", label: "备注", rows: 3, rules: { maxLength: 200 } },
      ],
    },
  },
  {
    code: "leave",
    name: "学生请假申请",
    description: "三天以内由辅导员审批，超过三天需院系复核。",
    schema: {
      title: "学生请假申请",
      description: "请如实填写请假事由与联系方式。",
      submitLabel: "提交请假",
      fields: [
        { id: "reason", type: "textarea", label: "请假事由", required: true, rows: 3, rules: { minLength: 5, maxLength: 200 } },
        { id: "startDate", type: "date", label: "开始日期", required: true, width: "half" },
        { id: "endDate", type: "date", label: "结束日期", required: true, width: "half" },
        { id: "contact", type: "phone", label: "联系电话", required: true, width: "half" },
        {
          id: "type",
          type: "radio",
          label: "请假类型",
          required: true,
          options: [
            { label: "事假", value: "personal" },
            { label: "病假", value: "sick" },
            { label: "公假", value: "public" },
          ],
        },
      ],
    },
  },
  {
    code: "thesis",
    name: "优秀论文评选",
    description: "提交论文参评，两位专家会签通过后进入公示。",
    schema: {
      title: "优秀论文评选",
      description: "提交后需要两位专家都同意，任一专家退回即终止。",
      submitLabel: "提交参评",
      fields: [
        { id: "paperTitle", type: "text", label: "论文题目", required: true },
        { id: "venue", type: "text", label: "发表期刊或会议", required: true, width: "half" },
        { id: "publishedAt", type: "date", label: "发表日期", required: true, width: "half" },
        { id: "summary", type: "textarea", label: "成果简介", required: true, rows: 4, rules: { maxLength: 500 } },
      ],
    },
  },
  {
    code: "room",
    name: "教室借用申请",
    description: "借用教室办活动，后勤处任一人审批即可。",
    schema: {
      title: "教室借用申请",
      description: "提交后由后勤处审批，任一位老师同意即通过。",
      submitLabel: "提交申请",
      fields: [
        { id: "room", type: "text", label: "教室", required: true, width: "half", placeholder: "例如 教三 201" },
        { id: "useDate", type: "date", label: "使用日期", required: true, width: "half" },
        { id: "purpose", type: "textarea", label: "用途", required: true, rows: 3 },
      ],
    },
  },
];


const DEMO_WORKFLOWS = [
  {
    code: "leave-approval",
    name: "请假审批",
    description: "辅导员审批后，病假追加院系复核，其余直接结束。",
    schema: {
      nodes: [
        { id: "start", type: "start", name: "发起" },
        { id: "counselor", type: "approval", name: "辅导员审批", assignee: { type: "role", value: "approver" } },
        { id: "college", type: "approval", name: "院系复核", assignee: { type: "role", value: "tenant_admin" } },
        { id: "end", type: "end", name: "结束" },
      ],
      edges: [
        { from: "start", to: "counselor" },
        {
          from: "counselor",
          to: "college",
          label: "病假需院系复核",
          condition: { field: "type", op: "eq", value: "sick" },
        },
        { from: "counselor", to: "end", label: "其他情况" },
        { from: "college", to: "end" },
      ],
    },
  },
  {
    code: "certificate-approval",
    name: "在读证明审批",
    description: "教务处一級审批后办结。",
    schema: {
      nodes: [
        { id: "start", type: "start", name: "发起" },
        { id: "office", type: "approval", name: "教务处审核", assignee: { type: "role", value: "tenant_admin" } },
        { id: "end", type: "end", name: "结束" },
      ],
      edges: [
        { from: "start", to: "office" },
        { from: "office", to: "end" },
      ],
    },
  },
  {
    code: "thesis-approval",
    name: "优秀论文评选审批",
    description: "两位专家会签，全部同意才算通过。",
    schema: {
      nodes: [
        { id: "start", type: "start", name: "发起" },
        {
          id: "review",
          type: "approval",
          name: "专家评审（会签）",
          approvalMode: "all",
          assignees: [
            { type: "role", value: "approver" },
            { type: "role", value: "tenant_admin" },
          ],
        },
        { id: "end", type: "end", name: "结束" },
      ],
      edges: [
        { from: "start", to: "review" },
        { from: "review", to: "end" },
      ],
    },
  },
  {
    code: "room-approval",
    name: "教室借用审批",
    description: "后勤处任一人同意即可通过（或签）。",
    schema: {
      nodes: [
        { id: "start", type: "start", name: "发起" },
        {
          id: "logistics",
          type: "approval",
          name: "后勤处审批（或签）",
          approvalMode: "any",
          assignees: [
            { type: "role", value: "approver" },
            { type: "role", value: "tenant_admin" },
          ],
        },
        { id: "end", type: "end", name: "结束" },
      ],
      edges: [
        { from: "start", to: "logistics" },
        { from: "logistics", to: "end" },
      ],
    },
  },
];

const DEMO_SERVICES = [
  {
    code: "certificate",
    name: "在读证明",
    description: "开具在读证明，支持自取或邮寄，教务处审核后办结。",
    category: "证明办理",
    formCode: "certificate",
    workflowCode: "certificate-approval",
    sort: 1,
  },
  {
    code: "leave",
    name: "学生请假",
    description: "三天以内辅导员审批，病假追加院系复核。",
    category: "学籍事务",
    formCode: "leave",
    workflowCode: "leave-approval",
    sort: 2,
  },
  {
    code: "thesis",
    name: "优秀论文评选",
    description: "报送参评论文，两位专家会签通过后公示。",
    category: "成果申报",
    formCode: "thesis",
    workflowCode: "thesis-approval",
    sort: 3,
  },
  {
    code: "room",
    name: "教室借用",
    description: "借用教室办活动，后勤处任一人审批即可。",
    category: "场地服务",
    formCode: "room",
    workflowCode: "room-approval",
    sort: 4,
  },
];

async function seedServices(tenantId: string) {
  for (const service of DEMO_SERVICES) {
    await prisma.serviceItem.upsert({
      where: { tenantId_code: { tenantId, code: service.code } },
      update: { ...service, tenantId, status: "ACTIVE" },
      create: { ...service, tenantId, status: "ACTIVE" },
    });
  }
}


const DEMO_DOCUMENTS = [
  {
    title: "在读证明办理办法",
    category: "证明办理",
    content: `一、适用范围
本办法适用于在校本科生申请开具在读证明。已毕业学生请前往档案馆办理学历证明。

二、办理流程
学生登录办事大厅提交申请，填写学号、姓名、用途与份数。申请提交后由教务处审核，审核通过后制作证明。

三、办理时限
教务处自收到申请之日起三个工作日内办结。寒暑假期间办理时间顺延，具体以通知为准。

四、领取方式
默认到教务处窗口自取，需携带学生证。如需邮寄，请在申请时勾选邮寄并填写收件地址，邮寄费用由学生自理。

五、收费标准
每人每学期前两份免费，超出的每份收取工本费五元。`,
  },
  {
    title: "学生请假管理规定",
    category: "学籍事务",
    content: `一、审批权限
请假三天以内由辅导员审批。三天以上或病假，需辅导员同意后报院系复核。

二、申请材料
请假须在办事大厅提交申请，写明事由、起止日期与联系电话。病假需在返校后补交医院证明。

三、销假要求
请假结束返校后应在一周内办理销假。未按时销假的，按旷课处理。

四、紧急情况
突发疾病或家庭紧急情况无法事先申请的，可先电话告知辅导员，返校后三日内补办手续。

五、请假期间的安全责任
请假期间学生的人身与财产安全由本人负责，学院不承担监管责任。`,
  },
  {
    title: "教室与场地预约须知",
    category: "场地预约",
    content: `一、预约时间
教室与会议室需提前两个工作日预约，临时使用请直接联系所在楼宇管理员。

二、预约流程
在办事大厅选择场地预约事项，填写使用时间、人数与用途，由后勤处审核。审核通过后系统发送确认通知。

三、使用规范
使用结束后应关闭电源、整理桌椅。损坏设备的，由申请人所在单位承担维修费用。

四、取消与违约
无法按时使用的，应提前一天取消预约。连续两次预约未使用的，暂停预约权限一个月。`,
  },
  {
    title: "常见问题",
    category: "常见问题",
    content: `问：在读证明可以加急吗？
答：常规办理为三个工作日。确有紧急需求的，可在申请备注中说明原因，由教务处酌情处理。

问：请假超过一周怎么办？
答：超过一周的请假除辅导员与院系审批外，还需报学生工作处备案。

问：证明可以代领吗？
答：可以。代领人需携带本人身份证与学生本人的委托说明。

问：办事大厅提交后多久能看到进度？
答：提交后即可在"我的申请"中查看当前节点，每次审批都会更新状态。`,
  },
];

async function seedKnowledge(tenantId: string) {
  // 已有文档时不再灌入：seed 是初始化，不是覆盖。
  // 否则每次部署都会删掉运营人员后来补充的知识库内容。
  const existing = await prisma.knowledgeDocument.count({ where: { tenantId } });
  if (existing > 0) return;

  for (const doc of DEMO_DOCUMENTS) {
    const created = await prisma.knowledgeDocument.create({
      data: { tenantId, title: doc.title, category: doc.category, content: doc.content },
    });
    const chunks = chunkText(doc.content, 100);
    await prisma.knowledgeChunk.createMany({
      data: chunks.map((content, index) => ({
        tenantId,
        documentId: created.id,
        seq: index,
        content,
      })),
    });
  }
}

async function seedWorkflows(tenantId: string) {
  for (const workflow of DEMO_WORKFLOWS) {
    await prisma.workflowDefinition.upsert({
      where: { tenantId_code: { tenantId, code: workflow.code } },
      update: {
        name: workflow.name,
        description: workflow.description,
        schema: workflow.schema,
        status: "PUBLISHED",
      },
      create: {
        tenantId,
        code: workflow.code,
        name: workflow.name,
        description: workflow.description,
        schema: workflow.schema,
        status: "PUBLISHED",
      },
    });
  }
}

async function seedForms(tenantId: string) {
  for (const form of DEMO_FORMS) {
    await prisma.formDefinition.upsert({
      where: { tenantId_code: { tenantId, code: form.code } },
      update: { name: form.name, description: form.description, schema: form.schema, status: "PUBLISHED" },
      create: {
        tenantId,
        code: form.code,
        name: form.name,
        description: form.description,
        schema: form.schema,
        status: "PUBLISHED",
      },
    });
  }
}

async function main() {
  const permissionIds = await seedPermissions();
  const tenants = MINIMAL ? TENANTS.slice(0, 1) : TENANTS;

  for (const spec of tenants) {
    const tenantId = await seedTenant(spec, permissionIds);
    console.log(`[seed] 租户 ${spec.name} (${spec.code}) -> ${tenantId}`);
    if (!MINIMAL && spec.code === PRIMARY.code) {
      await seedForms(tenantId);
      await seedWorkflows(tenantId);
      await seedServices(tenantId);
      await seedKnowledge(tenantId);
      console.log("[seed] 演示表单、流程与事项已写入");
    }
  }
  if (MINIMAL) console.log("[seed] 精简模式：未灌入演示表单、流程与知识库");

  const counts = {
    tenants: await prisma.tenant.count(),
    users: await prisma.user.count(),
    roles: await prisma.role.count(),
    permissions: await prisma.permission.count(),
    departments: await prisma.department.count(),
    forms: await prisma.formDefinition.count(),
    workflows: await prisma.workflowDefinition.count(),
    services: await prisma.serviceItem.count(),
    documents: await prisma.knowledgeDocument.count(),
    chunks: await prisma.knowledgeChunk.count(),
  };
  console.log("[seed] 完成", counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
