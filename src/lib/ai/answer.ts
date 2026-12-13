import { prisma } from "@/lib/db";
import { searchKnowledge, type RetrievedChunk } from "./retrieval";
import { buildProgressAnswer, detectProgressIntent } from "./progress";
import { workflowSchemaSchema } from "@/lib/workflow/schema";

export type Citation = {
  documentTitle: string;
  snippet: string;
  score: number;
};

export type AnswerResult = {
  mode: "llm" | "extractive" | "empty";
  answer: string;
  citations: Citation[];
};

const SYSTEM_PROMPT = `你是校园办事助手。只能依据提供的资料回答，不得编造。
回答要简短、直接给出办理步骤或时限。如果资料中没有答案，明确说"资料中没有相关内容"，并建议咨询对应部门。`;

async function callLLM(question: string, chunks: RetrievedChunk[]): Promise<string | null> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return null;

  const baseUrl = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL ?? "gpt-4o-mini";

  const context = chunks
    .map((chunk, index) => `[${index + 1}] 《${chunk.documentTitle}》\n${chunk.content}`)
    .join("\n\n");

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `资料：\n${context}\n\n问题：${question}` },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    return content || null;
  } catch {
    // 模型不可用时静默降级，保证演示现场不中断
    return null;
  }
}

export async function answerQuestion(
  tenantId: string,
  question: string,
  options?: { userId?: string },
): Promise<AnswerResult> {
  // 「我的申请到哪了」这类问题不该去知识库里捞，直接查本人的申请记录
  if (options?.userId && detectProgressIntent(question)) {
    const instances = await prisma.workflowInstance.findMany({
      where: { tenantId, initiatorId: options.userId },
      orderBy: { startedAt: "desc" },
      take: 5,
      select: {
        status: true,
        startedAt: true,
        currentNodeId: true,
        schemaSnapshot: true,
        definition: { select: { name: true } },
      },
    });

    const items = instances.map((instance) => {
      let currentNodeName: string | null = null;
      if (instance.currentNodeId) {
        const parsed = workflowSchemaSchema.safeParse(instance.schemaSnapshot);
        if (parsed.success) {
          currentNodeName =
            parsed.data.nodes.find((node) => node.id === instance.currentNodeId)?.name ?? null;
        }
      }
      return {
        title: instance.definition.name,
        status: instance.status as "RUNNING" | "APPROVED" | "REJECTED" | "CANCELED",
        startedAt: instance.startedAt,
        currentNodeName,
      };
    });

    return { mode: "extractive", answer: buildProgressAnswer(items), citations: [] };
  }

  return answerFromKnowledge(tenantId, question);
}

async function answerFromKnowledge(tenantId: string, question: string): Promise<AnswerResult> {
  const retrieved = await searchKnowledge(tenantId, question);

  if (retrieved.length === 0) {
    return {
      mode: "empty",
      answer:
        "知识库里没有检索到相关内容。可以换个说法，或直接咨询所在学院的教务老师。",
      citations: [],
    };
  }

  const citations: Citation[] = retrieved.map((chunk) => ({
    documentTitle: chunk.documentTitle,
    snippet: chunk.content.length > 90 ? `${chunk.content.slice(0, 90)}…` : chunk.content,
    score: Number(chunk.score.toFixed(2)),
  }));

  const llmAnswer = await callLLM(question, retrieved);
  if (llmAnswer) {
    return { mode: "llm", answer: llmAnswer, citations };
  }

  // 抽取式降级：先按文档聚合，再取该文档最相关的两段。
  // 单段排序容易挑中"提到实体名"的段落，而答案往往在相邻段落里。
  const byDocument = new Map<string, typeof retrieved>();
  for (const chunk of retrieved) {
    const list = byDocument.get(chunk.documentId) ?? [];
    list.push(chunk);
    byDocument.set(chunk.documentId, list);
  }

  let bestChunks = retrieved.slice(0, 1);
  let bestScore = -1;
  for (const list of byDocument.values()) {
    const total = list.reduce((sum, chunk) => sum + chunk.score, 0);
    if (total > bestScore) {
      bestScore = total;
      bestChunks = [...list].sort((a, b) => b.score - a.score).slice(0, 2);
    }
  }

  // 制度条文往往"结论那一段不重复实体名"，短文档整篇返回，长文档才截取
  const fullChunks = await prisma.knowledgeChunk.findMany({
    where: { documentId: bestChunks[0].documentId },
    orderBy: { seq: "asc" },
  });
  const fullText = fullChunks
    .map((chunk) => chunk.content.replace(/\s*\n\s*/g, " ").trim())
    .join(" ");

  const source =
    fullText.length <= 300
      ? fullText
      : bestChunks.map((chunk) => chunk.content.replace(/\s*\n\s*/g, " ").trim()).join(" ");
  const excerpt = source.length > 300 ? `${source.slice(0, 300)}…` : source;

  return {
    mode: "extractive",
    answer: `根据《${bestChunks[0].documentTitle}》：${excerpt}`,
    citations,
  };
}
