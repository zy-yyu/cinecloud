import { JsonImportForm } from "@/components/console/json-import-form";
import { importFormAction } from "../actions";

export function FormImportForm() {
  return (
    <JsonImportForm
      heading="粘贴表单 JSON"
      hint="在表单列表里点「导出」会得到这样的文件。导入后是草稿，编码冲突会自动加后缀。"
      placeholder={'{\n  "code": "leave",\n  "name": "学生请假",\n  "schema": { "fields": [...] }\n}'}
      backHref="/console/form"
      backLabel="返回表单列表"
      listHref="/console/form"
      listLabel="去看表单列表 →"
      action={importFormAction}
    />
  );
}
