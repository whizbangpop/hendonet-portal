import Link from "next/link";

export type Crumb = {
  label: string;
  href?: string;
};

// "Home > Help Desk > #1042", small and underlined, like the reference apps.
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-[11px] text-(--ink-muted)">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <span aria-hidden>&gt;</span>}
              {item.href && !isLast ? (
                <Link href={item.href} className="truncate">
                  {item.label}
                </Link>
              ) : (
                <span className="truncate" aria-current={isLast ? "page" : undefined}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
