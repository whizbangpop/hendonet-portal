"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; count?: number; match?: string };

// Tabs on the navy menu bar. The current page's tab is white.
export function NavLinks({ items, label }: { items: NavItem[]; label?: string }) {
  const pathname = usePathname();
  return (
    <ul className="flex shrink-0 items-end gap-0.5">
      {label && <li className="pb-1 pr-1.5 text-[10px] font-bold uppercase text-[#99bbdd]">{label}:</li>}
      {items.map((item) => {
        const prefix = item.match ?? item.href;
        const active = prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(prefix + "/");
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap border border-b-0 px-3.5 py-1 text-[11px] font-bold no-underline ${
                active
                  ? "border-white bg-white text-(--navy) visited:text-(--navy) hover:text-(--navy)"
                  : "border-[#6699cc] bg-(--box-title) text-white visited:text-white hover:bg-[#4477aa] hover:text-white"
              }`}
            >
              {item.label}
              {item.count ? (
                <span className="border border-[#996600] bg-(--flame) px-1 text-[10px] leading-[13px] text-black">{item.count}</span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
