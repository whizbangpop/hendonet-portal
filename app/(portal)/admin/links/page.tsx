import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/app/components/PageHeader";
import { LinksList } from "@/app/components/LinksList";
import { buttonClassName } from "@/app/components/ui/Button";

export const metadata = { title: "Home Links" };

export default async function AdminLinksPage() {
  const links = await prisma.homeLink.findMany({ orderBy: { order: "asc" } });

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Home Links" }]}
        title="Home Links"
        description="Services and links shown on the Home page. Restrict a link to authentik groups to hide it from other users."
        actions={
          <Link href="/admin/links/new" className={buttonClassName("primary", "sm")}>
            Add Home Link
          </Link>
        }
      />
      <section className="box">
        <div className="box-title">Home Links ({links.length})</div>
        <LinksList links={links.map((l) => ({ id: l.id, name: l.name, href: l.href, icon: l.icon, groups: l.groups }))} />
        {links.length > 1 && (
          <div className="border-t border-(--line) bg-(--surface-alt) px-2 py-1 text-[10px] text-(--ink-muted)">Use Up and Down, or drag a row, to change the order.</div>
        )}
      </section>
    </div>
  );
}
