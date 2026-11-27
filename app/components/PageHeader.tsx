import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/app/components/Breadcrumbs";

// Breadcrumbs, then the page title with a rule under it, a one-line
// description and any page-level buttons on the right.
export function PageHeader({
  crumbs,
  title,
  description,
  actions,
}: {
  crumbs?: Crumb[];
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      {crumbs && crumbs.length > 0 && <Breadcrumbs items={crumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-(--line-strong) pb-1">
        <h1 className="text-heading">{title}</h1>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {description && <p className="text-(--ink-muted)">{description}</p>}
    </div>
  );
}
