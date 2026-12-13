/** 粘贴 JSON 导入（表单/流程）的统一结果形状 */
export type JsonImportResult = {
  ok: boolean;
  error?: string;
  code?: string;
  name?: string;
  renamed?: boolean;
};
