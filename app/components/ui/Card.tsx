import type { ReactNode } from "react";

// A box with a solid blue title bar. `cardClassName` is the plain bordered
// box, for places that build their own contents.
export const cardClassName = "box";

export function Card({
  title,
  description,
  action,
  children,
  padded = true,
  className = "",
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  padded?: boolean;
  className?: string;
}) {
  return (
    <section className={`box ${className}`}>
      {(title || action) && (
        <div className="box-title">
          <h2 className="min-w-0 text-[12px] font-bold">{title}</h2>
          {action && <div className="shrink-0 font-normal">{action}</div>}
        </div>
      )}
      {description && <p className="border-b border-(--line) bg-(--surface-alt) px-2 py-1 text-[11px] text-(--ink-muted)">{description}</p>}
      <div className={padded ? "box-body" : ""}>{children}</div>
    </section>
  );
}
