import { prisma } from "@/lib/db";
import { tokenize, normalize } from "./chunker";

export type RetrievedChunk = {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  category: string | null;
  content: string;
  score: number;
};

export function scoreChunk(query: string, content: string): number {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return 0;

  const normalizedContent = normalize(content);
  let hits = 0;
  for (const token of queryTokens) {
    if (normalizedContent.includes(token)) hits += 1;
  }

  const coverage = hits / queryTokens.length;
  const exactBonus = normalizedContent.includes(normalize(query)) ? 0.4 : 0;
  return Math.min(1, coverage + exactBonus);
}

/**
 * 检索采用「字符二元切分 + 覆盖率」的朴素方案：
 * 不依赖外部向量服务，离线也能给出稳定结果。
 * 后续可替换为向量召回，接口保持不变。
 */
export async function searchKnowledge(
  tenantId: string,
  query: string,
  limit = 4,
): Promise<RetrievedChunk[]> {
  const chunks = await prisma.knowledgeChunk.findMany({
    where: { tenantId },
    include: { document: { select: { id: true, title: true, category: true } } },
    take: 500,
  });

  const scored = chunks
    .map((chunk) => {
      const contentScore = scoreChunk(query, chunk.content);
      // 标题命中往往比正文命中更能说明主题，单独给一档权重
      const titleScore = scoreChunk(query, chunk.document.title);
      return {
        chunkId: chunk.id,
        documentId: chunk.document.id,
        documentTitle: chunk.document.title,
        category: chunk.document.category,
        content: chunk.content,
        score: Math.min(1, contentScore + titleScore * 0.3),
      };
    })
    .filter((item) => item.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored;
}
