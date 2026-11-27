"use client";

import { useId, useRef } from "react";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function FilePicker({
  files,
  onChange,
  maxFiles,
  maxMb,
  compact = false,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  maxFiles: number;
  maxMb: number;
  compact?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  function add(list: FileList | null) {
    if (!list) return;
    onChange([...files, ...Array.from(list)].slice(0, maxFiles));
    if (input.current) input.current.value = "";
  }

  const tooBig = files.filter((f) => f.size > maxMb * 1024 * 1024);
  const full = files.length >= maxFiles;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className={`btn btn-sm ${full ? "pointer-events-none text-[#999999]" : ""}`} aria-disabled={full}>
          {compact ? "Attach..." : "Attach File..."}
        </label>
        {!compact && (
          <span className="text-[10px] text-(--ink-muted)">
            Max {maxFiles} files, {maxMb} MB each
          </span>
        )}
        <input id={id} ref={input} type="file" multiple className="sr-only" onChange={(e) => add(e.target.files)} />
      </div>
      {files.length > 0 && (
        <table className="data-grid max-w-md">
          <tbody>
            {files.map((f, i) => {
              const big = f.size > maxMb * 1024 * 1024;
              return (
                <tr key={`${f.name}-${i}`}>
                  <td className={`max-w-[240px] truncate ${big ? "text-(--danger) font-bold" : ""}`}>{f.name}</td>
                  <td className="whitespace-nowrap">{formatSize(f.size)}</td>
                  <td className="w-px">
                    <button
                      type="button"
                      onClick={() => onChange(files.filter((_, j) => j !== i))}
                      className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-[#0033cc] underline"
                      aria-label={`Remove ${f.name}`}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {tooBig.length > 0 && <p className="text-[11px] text-(--danger)">Files over {maxMb} MB cannot be uploaded. Remove them to continue.</p>}
    </div>
  );
}
