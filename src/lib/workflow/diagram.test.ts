import { describe, expect, it } from "vitest";
import { assignLayers, layoutDiagram, type DiagramEdgeInput, type DiagramNodeInput } from "./diagram";

const nodes: DiagramNodeInput[] = [
  { id: "start", type: "start", name: "开始" },
  { id: "a", type: "approval", name: "辅导员审批" },
  { id: "b", type: "approval", name: "院系审批" },
  { id: "end", type: "end", name: "结束" },
];

const edges: DiagramEdgeInput[] = [
  { from: "start", to: "a" },
  { from: "a", to: "b" },
  { from: "b", to: "end" },
];

describe("assignLayers", () => {
  it("按链路顺序分层", () => {
    const layers = assignLayers(nodes, edges);
    expect(layers.get("start")).toBe(0);
    expect(layers.get("a")).toBe(1);
    expect(layers.get("b")).toBe(2);
    expect(layers.get("end")).toBe(3);
  });

  it("分支取最长路径，不会塌到同一层", () => {
    const branchNodes: DiagramNodeInput[] = [
      ...nodes,
      { id: "c", type: "approval", name: "教务处备案" },
    ];
    const branchEdges: DiagramEdgeInput[] = [
      { from: "start", to: "a" },
      { from: "a", to: "b" },
      { from: "b", to: "c" },
      { from: "c", to: "end" },
      { from: "a", to: "end" },
    ];
    const layers = assignLayers(branchNodes, branchEdges);
    expect(layers.get("c")).toBe(3);
    expect(layers.get("end")).toBe(4);
  });

  it("环形连接不会死循环", () => {
    const cyclic: DiagramEdgeInput[] = [
      { from: "start", to: "a" },
      { from: "a", to: "b" },
      { from: "b", to: "a" },
      { from: "b", to: "end" },
    ];
    const layers = assignLayers(nodes, cyclic);
    expect(layers.get("a")).toBe(1);
    expect(layers.get("end")).toBeGreaterThan(layers.get("b") ?? 0);
  });

  it("游离节点被放到最后一层", () => {
    const orphanNodes: DiagramNodeInput[] = [...nodes, { id: "orphan", type: "approval", name: "没人走" }];
    const layers = assignLayers(orphanNodes, edges);
    expect(layers.get("orphan")).toBe(4);
  });
});

describe("layoutDiagram", () => {
  it("生成所有节点与连线", () => {
    const layout = layoutDiagram(nodes, edges);
    expect(layout.nodes).toHaveLength(4);
    expect(layout.edges).toHaveLength(3);
  });

  it("同层节点纵向错开", () => {
    const branchNodes: DiagramNodeInput[] = [
      { id: "start", type: "start", name: "开始" },
      { id: "a", type: "approval", name: "A" },
      { id: "b", type: "approval", name: "B" },
      { id: "end", type: "end", name: "结束" },
    ];
    const branchEdges: DiagramEdgeInput[] = [
      { from: "start", to: "a" },
      { from: "start", to: "b" },
      { from: "a", to: "end" },
      { from: "b", to: "end" },
    ];
    const layout = layoutDiagram(branchNodes, branchEdges);
    const a = layout.nodes.find((node) => node.id === "a")!;
    const b = layout.nodes.find((node) => node.id === "b")!;
    expect(a.layer).toBe(b.layer);
    expect(a.y).not.toBe(b.y);
  });

  it("画布尺寸覆盖所有节点", () => {
    const layout = layoutDiagram(nodes, edges);
    for (const node of layout.nodes) {
      expect(node.x + 148).toBeLessThanOrEqual(layout.width);
      expect(node.y + 56).toBeLessThanOrEqual(layout.height);
    }
  });

  it("连线是合法的 SVG path", () => {
    const layout = layoutDiagram(nodes, edges);
    for (const edge of layout.edges) {
      expect(edge.path.startsWith("M ")).toBe(true);
    }
  });

  it("条件文本作为连线标签", () => {
    const layout = layoutDiagram(nodes, [
      { from: "start", to: "a" },
      { from: "a", to: "b", condition: "天数 > 3" },
      { from: "b", to: "end" },
    ]);
    const labeled = layout.edges.find((edge) => edge.label);
    expect(labeled?.label).toBe("天数 > 3");
  });
});
