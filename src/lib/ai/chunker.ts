/**
 * 把长文本切成适合检索的片段。
 * 先按空行分段，再把短段合并到目标长度，过长的段落按句号切开。
 */
export function chunkText(content: string, targetLength = 220): string[] {
  const paragraphs = content
    .split(/\n\s*\n/)
    .map((item) => item.replace(/\s+$/g, "").trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";

  function flush() {
    if (buffer.trim()) chunks.push(buffer.trim());
    buffer = "";
  }

  for (const paragraph of paragraphs) {
    if (paragraph.length > targetLength * 2) {
      flush();
      const sentences = paragraph.split(/(?<=[。！？；])/).filter(Boolean);
      let sentenceBuffer = "";
      for (const sentence of sentences) {
        if ((sentenceBuffer + sentence).length > targetLength && sentenceBuffer) {
          chunks.push(sentenceBuffer.trim());
          sentenceBuffer = "";
        }
        sentenceBuffer += sentence;
      }
      if (sentenceBuffer.trim()) chunks.push(sentenceBuffer.trim());
      continue;
    }

    if ((buffer + paragraph).length > targetLength && buffer) {
      flush();
    }
    buffer += (buffer ? "\n" : "") + paragraph;
  }

  flush();
  return chunks;
}

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
}

/** 中文按二元切分，英文按词切分，两者合并用于检索打分 */
export function tokenize(text: string): string[] {
  const normalized = normalize(text);
  const tokens = new Set<string>();

  const latinWords = text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
  for (const word of latinWords) tokens.add(word);

  for (let i = 0; i < normalized.length - 1; i += 1) {
    tokens.add(normalized.slice(i, i + 2));
  }

  return [...tokens];
}
