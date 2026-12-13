/**
 * 流程定义的可视化布局。
 *
 * 只做「够用」的分层布局：从 start 节点做 BFS 分层，同层按出现顺序纵向排列。
 * 复杂流程（含环、跨层连线）也能画出来，只是连线可能交叉——比不画强得多。
 */
export type DiagramNodeInput = { id: string; type: "start" | "approval" | "end"; name: string };
export type DiagramEdgeInput = { from: string; to: string; condition?: string | null };

export type PlacedNode = DiagramNodeInput & {
  layer: number;
  row: number;
  x: number;
  y: number;
};

export type PlacedEdge = {
  from: string;
  to: string;
  path: string;
  label?: string;
};

export type DiagramLayout = {
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  width: number;
  height: number;
};

const NODE_WIDTH = 148;
const NODE_HEIGHT = 56;
// 水平间距要留得下连线上的条件文字，否则标签会被两侧方框压住
const H_GAP = 132;
const V_GAP = 34;
const PADDING = 24;

/**
 * 计算每个节点所在层级：先做拓扑排序，再按最长路径分层。
 *
 * 关键点是**先剔除回边**：审批流程里「驳回回到前一节点」很常见，
 * 直接在环上做最长路径松弛会让层数一直增长（实测能到 9 层以上）。
 */
export function assignLayers(nodes: DiagramNodeInput[], edges: DiagramEdgeInput[]): Map<string, number> {
  const layers = new Map<string, number>();
  const start = nodes.find((node) => node.type === "start") ?? nodes[0];
  if (!start) return layers;

  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    const list = outgoing.get(edge.from) ?? [];
    list.push(edge.to);
    outgoing.set(edge.from, list);
  }

  // 1. DFS 求后序（顺便记录哪些边是回边）
  const postOrder: string[] = [];
  const state = new Map<string, "visiting" | "done">();
  const backEdges = new Set<string>();

  function visit(id: string) {
    state.set(id, "visiting");
    for (const next of outgoing.get(id) ?? []) {
      const nextState = state.get(next);
      if (nextState === "visiting") {
        backEdges.add(`${id}->${next}`);
        continue;
      }
      if (nextState === "done") continue;
      visit(next);
    }
    state.set(id, "done");
    postOrder.push(id);
  }

  // 只从起点出发遍历：走不到的节点就是游离节点，最后统一放到末尾
  visit(start.id);

  // 2. 按拓扑序（后序反转）做最长路径分层，回边不参与
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    if (backEdges.has(`${edge.from}->${edge.to}`)) continue;
    const list = incoming.get(edge.to) ?? [];
    list.push(edge.from);
    incoming.set(edge.to, list);
  }

  for (const id of [...postOrder].reverse()) {
    if (id === start.id) {
      layers.set(id, 0);
      continue;
    }
    const parents = (incoming.get(id) ?? []).filter((parent) => layers.has(parent));
    layers.set(id, parents.length === 0 ? 0 : Math.max(...parents.map((parent) => layers.get(parent)! + 1)));
  }

  // 3. 与起点不连通的节点统一放到最后一层
  const maxLayer = layers.size > 0 ? Math.max(...layers.values()) : 0;
  for (const node of nodes) {
    if (!layers.has(node.id)) layers.set(node.id, maxLayer + 1);
  }

  return layers;
}

function anchorRight(node: PlacedNode) {
  return { x: node.x + NODE_WIDTH, y: node.y + NODE_HEIGHT / 2 };
}

function anchorLeft(node: PlacedNode) {
  return { x: node.x, y: node.y + NODE_HEIGHT / 2 };
}

function anchorBottom(node: PlacedNode) {
  return { x: node.x + NODE_WIDTH / 2, y: node.y + NODE_HEIGHT };
}

function anchorTop(node: PlacedNode) {
  return { x: node.x + NODE_WIDTH / 2, y: node.y };
}

/** 生成画布坐标系下的布局 */
export function layoutDiagram(nodes: DiagramNodeInput[], edges: DiagramEdgeInput[]): DiagramLayout {
  const layers = assignLayers(nodes, edges);

  const byLayer = new Map<number, DiagramNodeInput[]>();
  for (const node of nodes) {
    const layer = layers.get(node.id) ?? 0;
    const list = byLayer.get(layer) ?? [];
    list.push(node);
    byLayer.set(layer, list);
  }

  const placed: PlacedNode[] = [];
  for (const [layer, list] of [...byLayer.entries()].sort((a, b) => a[0] - b[0])) {
    list.forEach((node, row) => {
      placed.push({
        ...node,
        layer,
        row,
        x: PADDING + layer * (NODE_WIDTH + H_GAP),
        y: PADDING + row * (NODE_HEIGHT + V_GAP),
      });
    });
  }

  const byId = new Map(placed.map((node) => [node.id, node]));

  const placedEdges: PlacedEdge[] = [];
  for (const edge of edges) {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) continue;

    let path: string;
    if (to.layer > from.layer) {
      const a = anchorRight(from);
      const b = anchorLeft(to);
      const midX = (a.x + b.x) / 2;
      path = `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
    } else if (to.layer === from.layer) {
      const a = anchorBottom(from);
      const b = anchorTop(to);
      const midY = (a.y + b.y) / 2;
      path = `M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`;
    } else {
      // 回边（驳回回到前面的节点）：从下方绕回
      const a = anchorBottom(from);
      const b = anchorTop(to);
      const dip = Math.max(a.y, b.y) + 60;
      path = `M ${a.x} ${a.y} C ${a.x} ${dip}, ${b.x} ${dip}, ${b.x} ${b.y}`;
    }

    placedEdges.push({ from: edge.from, to: edge.to, path, label: edge.condition ?? undefined });
  }

  const width = Math.max(...placed.map((node) => node.x + NODE_WIDTH), NODE_WIDTH) + PADDING;
  const height = Math.max(...placed.map((node) => node.y + NODE_HEIGHT), NODE_HEIGHT) + PADDING;

  return { nodes: placed, edges: placedEdges, width, height };
}
