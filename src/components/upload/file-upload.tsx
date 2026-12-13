"use client";

import { useRef, useState } from "react";

type Props = {
  value?: string | null;
  onChange: (id: string | null) => void;
  accept?: string;
};

/** 附件上传：成功后回填附件 id，表单里只存 id */
export function FileUpload({ value, onChange, accept }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickedName, setPickedName] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body });
      const json = (await response.json()) as { id?: string; name?: string; error?: string };

      if (!response.ok || !json.id) {
        setError(json.error ?? "上传失败，请重试");
        return;
      }
      setPickedName(json.name ?? file.name);
      onChange(json.id);
    } catch {
      setError("网络异常，上传失败");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function clear() {
    setPickedName(null);
    setError(null);
    onChange(null);
  }

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm">
        <a
          href={`/api/files/${value}`}
          target="_blank"
          rel="noreferrer"
          className="truncate text-brand hover:underline"
        >
          {pickedName ?? "已上传附件"}
        </a>
        <button
          type="button"
          onClick={clear}
          className="ml-3 shrink-0 text-xs text-muted transition-colors hover:text-foreground"
        >
          移除
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-line bg-background px-3.5 py-2.5 text-sm text-muted transition-colors hover:border-brand/50">
        <span>{uploading ? "上传中…" : "点击选择文件"}</span>
        <span className="text-xs">PDF / 图片 / Office / ZIP，≤ 10MB</span>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          disabled={uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
