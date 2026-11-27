import { useId, type ReactNode, type TextareaHTMLAttributes } from "react";

export function Textarea({
  label,
  hint,
  className = "",
  id,
  ...rest
}: {
  label?: ReactNode;
  hint?: ReactNode;
  className?: string;
} & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const areaId = id ?? auto;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={areaId} className="font-bold text-(--ink)">
          {rest.required && <span className="text-(--danger)">* </span>}
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        className="min-h-20 resize-y border border-(--control) bg-white px-1 py-0.5 text-[12px] text-(--ink) placeholder:text-[#999999] focus:outline focus:outline-1 focus:outline-(--navy)"
        {...rest}
      />
      {hint && <span className="text-[11px] text-(--ink-muted)">{hint}</span>}
    </div>
  );
}
