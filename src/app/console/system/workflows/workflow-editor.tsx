"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { inputClass, labelClass } from "@/components/console/ui";
import { saveWorkflowAction } from "./actions";
import { APPROVAL_MODES, APPROVAL_MODE_LABEL } from "@/lib/workflow/assignees";
import {
  CONDITION_OPS,
  nextNodeId,
  toWorkflowSchema,
  type EdgeDraft,
  type NodeDraft,
} from "./builder";

type Role = { code: string; name: string };

export type EditorDraft = {
  id?: string;
  code: string;
  name: string;
  description: string;
  status: "DRAFT" | "PUBLISHED";
  nodes: NodeDraft[];
  edges: EdgeDraft[];
};

const OP_LABEL: Record<string, string> = {
  eq: "等于",
  neq: "不等于",
  gt: "大于",
  lt: "小于",
  includes: "包含",
};

function defaultDraft(): EditorDraft {
  return {
    code: "",
    name: "",
    description: "",
    status: "DRAFT",
    nodes: [
      { id: "start", type: "start", name: "发起", mode: "single", assignees: [] },
      { id: "n1", type: "approval", name: "审批", mode: "single", assignees: [{ type: "role", value: "" }] },
      { id: "end1", type: "end", name: "结束", mode: "single", assignees: [] },
    ],
    edges: [
      { key: "e0", from: "start", to: "n1", useCondition: false, field: "", op: "eq", value: "" },
      { key: "e1", from: "n1", to: "end1", useCondition: false, field: "", op: "eq", value: "" },
    ],
  };
}

export function WorkflowEditor({
  roles,
  fieldOptions,
  initial,
}: {
  roles: Role[];
  fieldOptions: string[];
  initial?: EditorDraft;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<EditorDraft>(initial ?? defaultDraft());
  const [error, setError] = useState<string | null>(null);

  const nodeName = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of draft.nodes) map.set(node.id, node.name || node.id);
    return map;
  }, [draft.nodes]);

  function setNode(id: string, patch: Partial<NodeDraft>) {
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) => (node.id === id ? { ...node, ...patch } : node)),
    }));
  }

  function setEdge(key: string, patch: Partial<EdgeDraft>) {
    setDraft((prev) => ({
      ...prev,
      edges: prev.edges.map((edge) => (edge.key === key ? { ...edge, ...patch } : edge)),
    }));
  }

  function addApproval() {
    const id = nextNodeId(draft.nodes, "approval");
    setDraft((prev) => ({
      ...prev,
      nodes: [...prev.nodes, { id, type: "approval", name: "审批", mode: "single", assignees: [{ type: "role", value: "" }] }],
    }));
  }

  function addEnd() {
    const id = nextNodeId(draft.nodes, "end");
    setDraft((prev) => ({
      ...prev,
      nodes: [...prev.nodes, { id, type: "end", name: "结束", mode: "single", assignees: [] }],
    }));
  }

  function updateAssignee(nodeId: string, index: number, patch: Partial<{ type: "role" | "user"; value: string }>) {
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, assignees: node.assignees.map((item, i) => (i === index ? { ...item, ...patch } : item)) }
          : node,
      ),
    }));
  }

  function addAssignee(nodeId: string) {
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, assignees: [...node.assignees, { type: "role" as const, value: "" }] }
          : node,
      ),
    }));
  }

  function removeAssignee(nodeId: string, index: number) {
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) =>
        node.id === nodeId
          ? { ...node, assignees: node.assignees.filter((_, i) => i !== index) }
          : node,
      ),
    }));
  }

  function removeNode(id: string) {
    setDraft((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((node) => node.id !== id),
      edges: prev.edges.filter((edge) => edge.from !== id && edge.to !== id),
    }));
  }

  function addEdge() {
    const first = draft.nodes[0]?.id ?? "";
    const second = draft.nodes[1]?.id ?? first;
    setDraft((prev) => ({
      ...prev,
      edges: [
        ...prev.edges,
        { key: `e${Date.now()}`, from: first, to: second, useCondition: false, field: "", op: "eq", value: "" },
      ],
    }));
  }

  function removeEdge(key: string) {
    setDraft((prev) => ({ ...prev, edges: prev.edges.filter((edge) => edge.key !== key) }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await saveWorkflowAction(
        {
          code: draft.code,
          name: draft.name,
          description: draft.description,
          status: draft.status,
          schema: toWorkflowSchema(draft.nodes, draft.edges),
        },
        initial?.id,
      );

      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/console/system/workflows");
      router.refresh();
    });
  }

  const preview = draft.edges
    .map((edge) => {
      const from = nodeName.get(edge.from) ?? edge.from;
      const to = nodeName.get(edge.to) ?? edge.to;
      const cond = edge.useCondition
        ? `（${edge.field || "字段"} ${OP_LABEL[edge.op]} ${edge.value || "值"}）`
        : "";
      return `${from} →${cond} ${to}`;
    })
    .join("；");

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>
      ) : null}

      <section className="rounded-xl border border-line bg-background p-6">
        <h2 className="text-sm font-semibold">基本信息</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="name">流程名称</label>
            <input
              id="name"
              className={inputClass}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="例如：请假审批"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="code">流程编码</label>
            <input
              id="code"
              className={inputClass}
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value.toLowerCase() })}
              placeholder="例如：leave-approval"
              disabled={Boolean(initial?.id)}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass} htmlFor="description">说明（可选）</label>
            <input
              id="description"
              className={inputClass}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="status">状态</label>
            <select
              id="status"
              className={inputClass}
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as EditorDraft["status"] })}
            >
              <option value="DRAFT">草稿（不可被事项引用）</option>
              <option value="PUBLISHED">已发布</option>
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">节点</h2>
          <div className="flex gap-2">
            <button type="button" onClick={addApproval} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-surface">
              + 审批节点
            </button>
            <button type="button" onClick={addEnd} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-surface">
              + 结束节点
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {draft.nodes.map((node) => (
            <div key={node.id} className="grid gap-3 rounded-lg border border-line p-3 md:grid-cols-12">
              <div className="md:col-span-2 flex items-center">
                <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-muted">
                  {node.type === "start" ? "开始" : node.type === "end" ? "结束" : "审批"}
                </span>
                <span className="ml-2 text-xs text-muted">{node.id}</span>
              </div>
              <div className="md:col-span-4">
                <input
                  className={inputClass + " w-full"}
                  value={node.name}
                  onChange={(e) => setNode(node.id, { name: e.target.value })}
                  placeholder="节点名称"
                />
              </div>
              {node.type === "approval" ? (
                <div className="md:col-span-5 space-y-2">
                  <select
                    className={inputClass + " w-full"}
                    value={node.mode}
                    onChange={(e) => setNode(node.id, { mode: e.target.value as NodeDraft["mode"] })}
                    aria-label="审批模式"
                  >
                    {APPROVAL_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {APPROVAL_MODE_LABEL[mode]}
                      </option>
                    ))}
                  </select>

                  {node.assignees.map((assignee, index) => (
                    <div key={index} className="flex gap-2">
                      <select
                        className={inputClass + " w-24"}
                        value={assignee.type}
                        onChange={(e) => updateAssignee(node.id, index, { type: e.target.value as "role" | "user", value: "" })}
                        aria-label="处理人类型"
                      >
                        <option value="role">角色</option>
                        <option value="user">账号</option>
                      </select>
                      {assignee.type === "role" ? (
                        <select
                          id={`assignee-${node.id}-${index}`}
                          className={inputClass + " flex-1"}
                          value={assignee.value}
                          onChange={(e) => updateAssignee(node.id, index, { value: e.target.value })}
                        >
                          <option value="">选择角色</option>
                          {roles.map((role) => (
                            <option key={role.code} value={role.code}>{role.name}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className={inputClass + " flex-1"}
                          value={assignee.value}
                          onChange={(e) => updateAssignee(node.id, index, { value: e.target.value })}
                          placeholder="账号邮箱"
                        />
                      )}
                      {node.assignees.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeAssignee(node.id, index)}
                          className="shrink-0 px-2 text-xs text-muted hover:text-red-600"
                        >
                          移除
                        </button>
                      ) : null}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => addAssignee(node.id)}
                    className="text-xs text-brand hover:underline"
                  >
                    + 添加处理人
                  </button>

                  {(() => {
                    const filled = node.assignees.filter((item) => item.value.trim());
                    const duplicated =
                      new Set(filled.map((item) => item.type + ":" + item.value)).size !== filled.length;

                    if (duplicated) {
                      return <p className="text-xs text-amber-600">有重复的处理人，请去掉多余的</p>;
                    }
                    if (node.mode === "all" && filled.length < 2) {
                      return <p className="text-xs text-amber-600">会签需要至少两个处理人</p>;
                    }
                    if (node.mode === "any" && filled.length < 2) {
                      return <p className="text-xs text-muted">或签只有一个人时等同于单人审批</p>;
                    }
                    return null;
                  })()}
                </div>
              ) : (
                <div className="md:col-span-5" />
              )}
              <div className="md:col-span-1 flex items-center justify-end">
                {node.type === "start" ? null : (
                  <button type="button" onClick={() => removeNode(node.id)} className="text-xs text-red-600/80 hover:text-red-600">
                    删除
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-line bg-background p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">连线</h2>
          <button type="button" onClick={addEdge} className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:bg-surface">
            + 连线
          </button>
        </div>
        <p className="mt-1 text-xs text-muted">不勾选条件即为默认分支；同一节点的多条连线按顺序匹配，默认分支应放最后。</p>

        <div className="mt-4 space-y-3">
          {draft.edges.map((edge) => (
            <div key={edge.key} className="space-y-2 rounded-lg border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <select className={inputClass} value={edge.from} onChange={(e) => setEdge(edge.key, { from: e.target.value })}>
                  {draft.nodes.map((node) => (
                    <option key={node.id} value={node.id}>{node.name || node.id}</option>
                  ))}
                </select>
                <span className="text-muted">→</span>
                <select className={inputClass} value={edge.to} onChange={(e) => setEdge(edge.key, { to: e.target.value })}>
                  {draft.nodes.map((node) => (
                    <option key={node.id} value={node.id}>{node.name || node.id}</option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={edge.useCondition}
                    onChange={(e) => setEdge(edge.key, { useCondition: e.target.checked })}
                    className="accent-brand"
                  />
                  条件分支
                </label>
                <button type="button" onClick={() => removeEdge(edge.key)} className="ml-auto text-xs text-red-600/80 hover:text-red-600">
                  删除
                </button>
              </div>

              {edge.useCondition ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className={inputClass + " w-40"}
                    list="workflow-field-options"
                    value={edge.field}
                    onChange={(e) => setEdge(edge.key, { field: e.target.value })}
                    placeholder="表单字段 id"
                  />
                  <select
                    className={inputClass}
                    value={edge.op}
                    onChange={(e) => setEdge(edge.key, { op: e.target.value as EdgeDraft["op"] })}
                  >
                    {CONDITION_OPS.map((op) => (
                      <option key={op} value={op}>{OP_LABEL[op]}</option>
                    ))}
                  </select>
                  <input
                    className={inputClass + " w-32"}
                    value={edge.value}
                    onChange={(e) => setEdge(edge.key, { value: e.target.value })}
                    placeholder="比较值"
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>

        <datalist id="workflow-field-options">
          {fieldOptions.map((field) => (
            <option key={field} value={field} />
          ))}
        </datalist>
      </section>

      <section className="rounded-xl border border-line bg-surface/50 p-4 text-sm text-muted">
        <p className="text-xs font-medium text-foreground">流程预览</p>
        <p className="mt-1 text-xs leading-6">{preview || "还没有连线"}</p>
      </section>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "保存中…" : initial?.id ? "保存流程" : "创建流程"}
        </button>
        <Link
          href="/console/system/workflows"
          className="rounded-lg border border-line px-5 py-2.5 text-sm text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          取消
        </Link>
      </div>
    </form>
  );
}
