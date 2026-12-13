import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { answerQuestion } from "../src/lib/ai/answer";
import { searchKnowledge } from "../src/lib/ai/retrieval";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

async function main() {
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { code: "demo" } });

  const questions = [
    "办在读证明要多久？",
    "请假三天以上找谁批？",
    "教室需要提前多久预约？",
    "食堂几点开门？",
  ];

  for (const question of questions) {
    const hits = await searchKnowledge(tenant.id, question);
    const result = await answerQuestion(tenant.id, question);
    console.log("\n问：" + question);
    console.log("  命中片段: " + hits.length + "（最高分 " + (hits[0]?.score.toFixed(2) ?? "-") + "）");
    console.log("  模式: " + result.mode);
    console.log("  回答: " + result.answer.replace(/\n/g, " "));
    console.log("  依据: " + result.citations.map((c) => c.documentTitle).join(" / "));
  }
}

main().finally(async () => {
  await prisma.$disconnect();
});
