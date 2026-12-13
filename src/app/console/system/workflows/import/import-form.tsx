import { JsonImportForm } from "@/components/console/json-import-form";
import { importWorkflowAction } from "../actions";

export function WorkflowImportForm() {
  return (
    <JsonImportForm
      heading="粘贴流程 JSON"
      hint="在流程列表里点「导出」会得到这样的文件。导入后以草稿状态创建，编码冲突会自动加后缀。"
      placeholder={'{\n  "code": "leave-approval",\n  "name": "请假审批",\n  "schema": { "nodes": [...], "edges": [...] }\n}'}
      backHref="/console/system/workflows"
      backLabel="返回流程列表"
      listHref="/console/system/workflows"
      listLabel="去看流程列表 →"
      action={importWorkflowAction}
    />
  );
}
