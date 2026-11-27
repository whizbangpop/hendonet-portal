import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export const fieldShell = "border border-(--control) bg-white text-(--ink) focus-within:outline focus-within:outline-1 focus-within:outline-(--navy)";

export function Input({
  label,
  hint,
  error,
  prefix,
  className = "",
  id,
  ...rest
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  prefix?: ReactNode;
  className?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={inputId} className="font-bold text-(--ink)">
          {rest.required && <span className="text-(--danger)">* </span>}
          {label}
        </label>
      )}
      <div className={`flex items-center gap-1 px-1 ${fieldShell} ${error ? "border-(--danger)" : ""}`}>
        {prefix && <span className="font-mono text-[11px] text-(--ink-muted)">{prefix}</span>}
        <input
          id={inputId}
          className="min-h-[22px] min-w-0 flex-1 border-none bg-transparent px-0.5 py-0.5 text-[12px] text-(--ink) outline-none placeholder:text-[#999999]"
          aria-invalid={error ? true : undefined}
          {...rest}
        />
      </div>
      {hint && !error && <span className="text-[11px] text-(--ink-muted)">{hint}</span>}
      {error && <span className="text-[11px] text-(--danger)">{error}</span>}
    </div>
  );
}
