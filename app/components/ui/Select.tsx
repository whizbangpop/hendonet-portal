import { useId, type ReactNode, type SelectHTMLAttributes } from "react";

export function Select({
  label,
  hint,
  className = "",
  children,
  id,
  ...rest
}: {
  label?: ReactNode;
  hint?: ReactNode;
  className?: string;
  children?: ReactNode;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label htmlFor={selectId} className="font-bold text-(--ink)">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className="min-h-[22px] w-full cursor-pointer border border-(--control) bg-white px-0.5 py-0.5 text-[12px] text-(--ink) focus:outline focus:outline-1 focus:outline-(--navy)"
        {...rest}
      >
        {children}
      </select>
      {hint && <span className="text-[11px] text-(--ink-muted)">{hint}</span>}
    </div>
  );
}
