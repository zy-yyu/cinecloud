"use client";

import { PasteImportForm } from "@/components/console/paste-import-form";
import { importDepartmentsAction } from "../actions";

const EXAMPLE = `# 部门名称,编码,上级编码,排序
信息工程学院,xxgc
计算机科学系,cs,xxgc,10
软件工程系,se,xxgc,20
教务处,jwc,,5`;

export function DepartmentImportForm() {
  return (
    <PasteImportForm
      title="粘贴部门列表"
      example={EXAMPLE}
      hint={
        <p>
          每行一个部门：<span className="font-mono">名称,编码[,上级编码][,排序]</span>。
          支持中英文逗号与制表符，<span className="font-mono">#</span> 开头的行会被忽略。
          上级可以来自这次导入，也可以已经存在于系统中。
        </p>
      }
      backHref="/console/system/departments"
      backLabel="返回部门列表"
      submit={async (text) => {
        const summary = await importDepartmentsAction(text);
        return {
          ok: summary.ok,
          error: summary.error,
          created: summary.created.map((row) => ({ label: `${row.name}（${row.code}）` })),
          skipped: summary.skipped.map((row) => ({ label: row.code, reason: row.reason })),
          failed: summary.failed.map((row) => ({
            line: row.line,
            label: row.code,
            message: row.message,
          })),
        };
      }}
    />
  );
}
