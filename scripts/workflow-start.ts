import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { startInstance } from "../src/lib/workflow/engine";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

async function main() {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { code: "demo" } });
  const student = await prisma.user.findFirstOrThrow({ where: { tenantId: tenant.id, email: "student@demo.edu" } });

  const result = await startInstance({
    tenantId: tenant.id,
    definitionCode: "leave-approval",
    initiatorId: student.id,
    formCode: "leave",
    formData: {
      reason: "参加省级程序设计竞赛集训",
      startDate: "2026-12-08",
      endDate: "2026-12-10",
      contact: "13800001111",
      type: "sick",
    },
  });

  if (!result.ok) throw new Error(result.error);
  console.log("INSTANCE=" + result.data.instanceId);
}

main().finally(async () => {
  await prisma.$disconnect();
});
