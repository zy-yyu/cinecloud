"use client";

import { PasteImportForm } from "@/components/console/paste-import-form";
import { importUsersAction } from "../actions";

const EXAMPLE = `# 姓名,邮箱,角色编码[,部门编码][,初始密码]
张三,zhangsan@demo.edu,student
李四,lisi@demo.edu,teacher;dean,cs
王五,wangwu@demo.edu,student,cs,Init@2026`;

export function UserImportForm({ roleCodes }: { roleCodes: string[] }) {
  return (
    <PasteImportForm
      title="粘贴用户列表"
      example={EXAMPLE}
      hint={
        <>
          <p>
            每行一个用户：<span className="font-mono">姓名,邮箱,角色编码[,部门编码][,初始密码]</span>。
            多个角色用 <span className="font-mono">;</span> 分隔。不填密码会自动生成随机密码，导入后在下方显示一次。
          </p>
          <p className="mt-2">
            可用角色：
            <span className="font-mono">{roleCodes.join(" / ") || "（尚无角色）"}</span>
          </p>
        </>
      }
      backHref="/console/system/users"
      backLabel="返回用户列表"
      submit={async (text) => {
        const summary = await importUsersAction(text);
        return {
          ok: summary.ok,
          error: summary.error,
          created: summary.created.map((row) => ({
            label: `${row.name}（${row.email}）`,
            note: row.password,
          })),
          skipped: summary.skipped.map((row) => ({ label: row.email, reason: row.reason })),
          failed: summary.failed.map((row) => ({
            line: row.line,
            label: row.email,
            message: row.message,
          })),
        };
      }}
    />
  );
}
