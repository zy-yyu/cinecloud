import { layoutDiagram, type DiagramEdgeInput, type DiagramNodeInput } from "@/lib/workflow/diagram";

const NODE_WIDTH = 148;
const NODE_HEIGHT = 56;

const STYLE: Record<string, { fill: string; stroke: string; text: string }> = {
  start: { fill: "#ecfdf5", stroke: "#059669", text: "#065f46" },
  approval: { fill: "#eff6ff", stroke: "#2563eb", text: "#1e3a8a" },
  end: { fill: "#f8fafc", stroke: "#64748b", text: "#334155" },
};

/** 流程图：服务端渲染成 SVG，不依赖任何前端库 */
export function WorkflowDiagram({
  nodes,
  edges,
}: {
  nodes: DiagramNodeInput[];
  edges: DiagramEdgeInput[];
}) {
  const layout = layoutDiagram(nodes, edges);

  if (layout.nodes.length === 0) {
    return <p className="text-sm text-muted">还没有节点。</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-background p-4">
      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        width={layout.width}
        height={layout.height}
        role="img"
        aria-label="流程图"
        className="max-w-none"
      >
        <defs>
          <marker id="diagram-arrow" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
            <path d="M0,0 L0,6 L9,3 z" fill="#94a3b8" />
          </marker>
        </defs>

        {layout.edges.map((edge, index) => (
          <path
            key={`${edge.from}-${edge.to}-${index}`}
            d={edge.path}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.5"
            markerEnd="url(#diagram-arrow)"
          />
        ))}

        {layout.nodes.map((node) => {
          const style = STYLE[node.type] ?? STYLE.approval;
          return (
            <g key={node.id}>
              <rect
                x={node.x}
                y={node.y}
                width={NODE_WIDTH}
                height={NODE_HEIGHT}
                rx={12}
                fill={style.fill}
                stroke={style.stroke}
                strokeWidth="1.5"
              />
              <text
                x={node.x + NODE_WIDTH / 2}
                y={node.y + NODE_HEIGHT / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={style.text}
                fontSize="13"
                fontWeight="500"
              >
                {node.name.length > 12 ? `${node.name.slice(0, 12)}…` : node.name}
              </text>
            </g>
          );
        })}

        {layout.edges
          .filter((edge) => edge.label)
          .map((edge, index) => {
            const from = layout.nodes.find((node) => node.id === edge.from);
            const to = layout.nodes.find((node) => node.id === edge.to);
            if (!from || !to) return null;

            // 放在两个方框之间的空隙里，并垫一块白底，避免压在边框上被裁掉
            const full = edge.label!;
            const label = full.length > 18 ? `${full.slice(0, 18)}…` : full;
            const textWidth = label.length * 6.4 + 12;
            const x = (from.x + NODE_WIDTH + to.x) / 2;
            const y = (from.y + to.y) / 2 + NODE_HEIGHT / 2 - 9;

            return (
              <g key={`label-${index}`}>
                <rect
                  x={x - textWidth / 2}
                  y={y - 9}
                  width={textWidth}
                  height={15}
                  rx={4}
                  fill="#ffffff"
                  fillOpacity={0.92}
                />
                <text x={x} y={y + 2} fontSize="10" fill="#64748b" textAnchor="middle">
                  {label}
                </text>
              </g>
            );
          })}
      </svg>
    </div>
  );
}
