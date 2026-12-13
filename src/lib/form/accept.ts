/** 附件类型分组：表单字段用「只允许 PDF/图片」这类粗粒度约束，不直接写 MIME */
export const ATTACHMENT_KINDS = ["image", "pdf", "office", "archive"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

export const ATTACHMENT_KIND_LABEL: Record<AttachmentKind, string> = {
  image: "图片",
  pdf: "PDF",
  office: "Office 文档",
  archive: "压缩包",
};

const OFFICE_MIME = new Set([
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const ARCHIVE_MIME = new Set([
  "application/zip",
  "application/x-zip-compressed",
  "application/x-rar-compressed",
  "application/vnd.rar",
  "application/x-7z-compressed",
]);

/** 某个 MIME 属于哪个分组 */
export function kindOfMime(mime: string): AttachmentKind | null {
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (OFFICE_MIME.has(mime)) return "office";
  if (ARCHIVE_MIME.has(mime)) return "archive";
  return null;
}

/** 文件是否符合字段允许的类型；未配置 accept 时一律通过 */
export function matchesAccept(mime: string, accept?: AttachmentKind[]): boolean {
  if (!accept || accept.length === 0) return true;
  const kind = kindOfMime(mime);
  return kind !== null && accept.includes(kind);
}

/** 生成 input[accept] 属性值，供渲染器做前端限制 */
export function acceptAttribute(accept?: AttachmentKind[]): string | undefined {
  if (!accept || accept.length === 0) return undefined;

  const parts: string[] = [];
  for (const kind of accept) {
    if (kind === "image") parts.push("image/*");
    if (kind === "pdf") parts.push("application/pdf");
    if (kind === "office") {
      parts.push(
        ".doc,.docx,.xls,.xlsx,.ppt,.pptx",
      );
    }
    if (kind === "archive") parts.push(".zip,.rar,.7z");
  }
  return parts.join(",");
}

/** 允许类型的中文说明，展示在字段下方 */
export function acceptLabel(accept?: AttachmentKind[]): string | null {
  if (!accept || accept.length === 0) return null;
  return accept.map((kind) => ATTACHMENT_KIND_LABEL[kind]).join("、");
}
