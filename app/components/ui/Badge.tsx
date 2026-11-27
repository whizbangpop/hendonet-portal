import type { ReactNode } from "react";

type Tone = "neutral" | "brand" | "success" | "danger" | "warning";

// Small square-cornered tags with a 1px border and a flat fill.
const toneClasses: Record<Tone, string> = {
  neutral: "border-(--line-strong) bg-(--header-bg) text-(--ink)",
  brand: "border-(--ember-strong) bg-(--ember) text-white",
  success: "border-[#009900] bg-(--ok-soft) text-(--ok)",
  danger: "border-(--danger) bg-(--danger) text-white",
  warning: "border-[#cc9900] bg-(--flame-soft) text-(--flame-text)",
};

export function Badge({ children, tone = "neutral", className = "" }: { children?: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap border px-1.5 text-[10px] font-bold leading-[15px] ${toneClasses[tone]} ${className}`}>
      {children}
    </span>
  );
}
