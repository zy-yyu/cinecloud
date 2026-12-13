import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { startInstance, completeTask } from "../src/lib/workflow/engine";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

async function main() {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { code: "demo" } });
  const student = await prisma.user.findFirstOrThrow({ where: { tenantId: tenant.id, email: "student@demo.edu" } });
  const teacher = await prisma.user.findFirstOrThrow({ where: { tenantId: tenant.id, email: "teacher@demo.edu" } });
  const admin = await prisma.user.findFirstOrThrow({ where: { tenantId: tenant.id, email: "dean@demo.edu" } });

  async function pendingTask(userId: string) {
    return prisma.workflowTask.findFirst({
      where: { tenantId: tenant.id, assigneeId: userId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
    });
  }

  async function run(label: string, formData: Record<string, unknown>, action: "approve" | "reject" = "approve") {
    const started = await startInstance({
      tenantId: tenant.id,
      definitionCode: "leave-approval",
      initiatorId: student.id,
      formCode: "leave",
      formData,
    });
    if (!started.ok) throw new Error(started.error);
    const instanceId = started.data.instanceId;

    const t1 = await pendingTask(teacher.id);
    if (!t1) throw new Error("辅导员没有收到待办");
    const r1 = await completeTask({ tenantId: tenant.id, taskId: t1.id, actorId: teacher.id, action, comment: "辅导员意见" });
    if (!r1.ok) throw new Error(r1.error);

    const afterTeacher = await prisma.workflowInstance.findUniqueOrThrow({ where: { id: instanceId } });

    let secondStep = "无";
    if (afterTeacher.status === "RUNNING") {
      const t2 = await pendingTask(admin.id);
      if (!t2) throw new Error("院系没有收到待办");
      const r2 = await completeTask({ tenantId: tenant.id, taskId: t2.id, actorId: admin.id, action: "approve", comment: "院系同意" });
      if (!r2.ok) throw new Error(r2.error);
      secondStep = "院系复核";
    }

    const final = await prisma.workflowInstance.findUniqueOrThrow({ where: { id: instanceId } });
    const logs = await prisma.workflowLog.findMany({ where: { instanceId }, orderBy: { createdAt: "asc" } });

    console.log(`\n[${label}] 第二环节: ${secondStep}`);
    console.log(`  最终状态: ${final.status}`);
    console.log("  流转: " + logs.map((log) => `${log.nodeName ?? "-"}:${log.action}`).join(" -> "));
  }

  await run("病假（应走两级）", { reason: "发烧需要就医", type: "sick", contact: "13800000000" });
  await run("事假（应一级结束）", { reason: "家中有事", type: "personal", contact: "13800000000" });
  await run("驳回", { reason: "测试驳回", type: "personal", contact: "13800000000" }, "reject");

  const total = await prisma.workflowInstance.count();
  console.log(`\n实例总数: ${total}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
