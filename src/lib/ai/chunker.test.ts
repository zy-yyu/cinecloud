import { describe, expect, it } from "vitest";
import { chunkText, normalize, tokenize } from "./chunker";
import { scoreChunk } from "./retrieval";

describe("chunkText", () => {
  it("长段落按句号切分", () => {
    const long = "第一句话说明背景。第二句话说明流程。第三句话说明时限。第四句话说明费用。".repeat(3);
    const chunks = chunkText(long, 40);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length > 0)).toBe(true);
  });

  it("短段落会合并到目标长度", () => {
    const text = "第一段。\n\n第二段。\n\n第三段。";
    const chunks = chunkText(text, 100);
    expect(chunks).toHaveLength(1);
  });

  it("空文本返回空数组", () => {
    expect(chunkText("   \n\n  ")).toHaveLength(0);
  });
});

describe("tokenize", () => {
  it("中文按二元切分", () => {
    const tokens = tokenize("在读证明");
    expect(tokens).toContain("在读");
    expect(tokens).toContain("证明");
  });

  it("英文按词切分", () => {
    expect(tokenize("apply leave")).toContain("apply");
  });
});

describe("normalize", () => {
  it("去掉标点与空白", () => {
    expect(normalize("在读证明，多久？")).toBe("在读证明多久");
  });
});

describe("scoreChunk", () => {
  const content = "教务处自收到申请之日起三个工作日内办结。";

  it("相关内容得分高于无关内容", () => {
    const relevant = scoreChunk("几个工作日办结", content);
    const irrelevant = scoreChunk("食堂几点开门", content);
    expect(relevant).toBeGreaterThan(irrelevant);
  });

  it("同义改写召回不到（关键词方案的已知限制）", () => {
    // 问"办理时限"与正文"办结"没有共同词元，这是换成向量召回要解决的问题
    expect(scoreChunk("办理时限是多久", content)).toBe(0);
  });

  it("完全包含问题时得分更高", () => {
    const withExact = scoreChunk("三个工作日", content);
    const withoutExact = scoreChunk("五个星期", content);
    expect(withExact).toBeGreaterThan(withoutExact);
  });

  it("得分不超过 1", () => {
    expect(scoreChunk(content, content)).toBeLessThanOrEqual(1);
  });
});
