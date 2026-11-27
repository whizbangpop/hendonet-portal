import Link from "next/link";

// A row of small grey tabs inside a box, for filters like Open / Resolved.
export function SubTabs({ tabs }: { tabs: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label="Filter" className="flex gap-0.5 border-b border-(--line-strong) bg-(--header-bg) px-1.5 pt-1.5">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={`-mb-px border border-(--line-strong) px-3 py-0.5 text-[11px] no-underline ${
            t.active
              ? "border-b-white bg-white font-bold text-(--ink) visited:text-(--ink) hover:text-(--ink)"
              : "bg-[#d4d4d4] text-(--ink) visited:text-(--ink) hover:bg-[#e0e0e0] hover:text-(--ink)"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
