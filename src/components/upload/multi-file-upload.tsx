"use client";

import { useRef, useState } from "react";
import { MAX_FILES } from "@/lib/form/schema";

type Props = {
  value?: string[];
  onChange: (ids: string[]) => void;
  accept?: string;
};

/** 多附件上传：逐个上传，成功后把附件 id 追加进数组 */
export function MultiFileUpload({ value = [], onChange, accept }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function uploadOne(file: File): Promise<string | null> {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("/api/upload", { method: "POST", body });
    const json = (await response.json()) as { id?: string; error?: string };
    if (!response.ok || !json.id) {
      setError(json.error ?? `${file.name} 上传失败`);
      return null;
    }
    return json.id;
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);

    const room = MAX_FILES - value.length;
    if (room <= 0) {
      setError(`最多上传 ${MAX_FILES} 个附件，请先移除已上传的文件`);
      setUploading(false);
      return;
    }

    const picked = Array.from(files).slice(0, room);
    const uploaded: string[] = [];
    for (const file of picked) {
      const id = await uploadOne(file);
      if (id) uploaded.push(id);
    }

    if (uploaded.length > 0) onChange([...value, ...uploaded]);
    if (files.length > room) {
      setError(`一次最多上传 ${room} 个，超出部分未处理`);
    }

    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeAt(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <ul className="space-y-1.5">
          {value.map((id, index) => (
            <li
              key={id}
              className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2 text-sm"
            >
              <a href={`/api/files/${id}`} target="_blank" rel="noreferrer" className="truncate text-brand hover:underline">
                附件 {index + 1}
              </a>
              <button
                type="button"
                onClick={() => removeAt(index)}
                className="ml-3 shrink-0 text-xs text-muted transition-colors hover:text-red-600"
              >
                移除
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {value.length < MAX_FILES ? (
        <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-line bg-background px-3.5 py-2.5 text-sm text-muted transition-colors hover:border-brand/50">
          <span>
            {uploading ? "上传中…" : `点击选择文件（已上传 ${value.length}/${MAX_FILES}）`}
          </span>
          <span className="text-xs">可多选</span>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={accept}
            className="hidden"
            disabled={uploading}
            onChange={(event) => void handleFiles(event.target.files)}
          />
        </label>
      ) : null}

      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
