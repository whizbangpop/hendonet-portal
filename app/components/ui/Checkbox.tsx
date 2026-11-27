import type { InputHTMLAttributes, ReactNode } from "react";

export function Checkbox({
  label,
  hint,
  className = "",
  ...rest
}: {
  label?: ReactNode;
  hint?: ReactNode;
  className?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`inline-flex select-none items-start gap-1.5 ${rest.disabled ? "cursor-default text-[#999999]" : "cursor-pointer"} ${className}`}>
      <input type="checkbox" className="mt-px h-[13px] w-[13px] shrink-0 cursor-pointer" {...rest} />
      {(label || hint) && (
        <span>
          {label && <span className="block">{label}</span>}
          {hint && <span className="block text-[11px] text-(--ink-muted)">{hint}</span>}
        </span>
      )}
    </label>
  );
}
