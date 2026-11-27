import Link from "next/link";
import { auth, signOutEverywhere } from "@/auth";
import { isAdmin } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { PORTAL_NAME } from "@/lib/brand";
import { NavLinks, type NavItem } from "@/app/components/NavLinks";

// White title header, then the navy menu bar with tabs. Admin pages get
// their own tabs on the right of the bar.
export async function SiteHeader() {
  const session = await auth();
  if (!session) return null;
  const admin = isAdmin(session);

  const openCount = admin ? await prisma.ticket.count({ where: { status: "open" } }) : 0;

  const items: NavItem[] = [
    { href: "/", label: "Home" },
    { href: "/tickets", label: "My Tickets" },
    { href: "/forms", label: "Forms" },
  ];
  const adminItems: NavItem[] = admin
    ? [
        { href: "/admin/tickets", label: "Help Desk", count: openCount },
        { href: "/admin/forms", label: "Form Admin" },
        { href: "/admin/links", label: "Home Links" },
        { href: "/admin/short-links", label: "Short Links" },
      ]
    : [];

  const who = session.user.name ? `${session.user.name} (${session.user.username})` : session.user.username;

  return (
    <header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--line-strong) bg-white px-3 py-2">
        <Link href="/" className="text-[18px] font-bold text-(--navy) no-underline visited:text-(--navy) hover:text-(--navy)">
          {PORTAL_NAME}
        </Link>
        <div className="flex items-center gap-2 text-[11px] text-[#333333]">
          <span>
            Logged in as: <b>{who}</b>
          </span>
          <span aria-hidden>|</span>
          <form
            action={async () => {
              "use server";
              await signOutEverywhere();
            }}
          >
            <button type="submit" className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-[#0033cc] underline">
              Sign Out
            </button>
          </form>
        </div>
      </div>
      <nav aria-label="Main" className="flex items-end justify-between gap-4 overflow-x-auto border-b-[3px] border-(--box-title) bg-(--navy) px-3 pt-1.5">
        <NavLinks items={items} />
        {admin && <NavLinks items={adminItems} label="Admin" />}
      </nav>
    </header>
  );
}
