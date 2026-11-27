import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/app/components/PageHeader";
import { ShortLinksList } from "@/app/components/ShortLinksList";
import { buttonClassName } from "@/app/components/ui/Button";

export const metadata = { title: "Short Links" };

export default async function AdminShortLinksPage() {
  const links = await prisma.shortLink.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <div className="space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Short Links" }]}
        title="Short Links"
        description="Short addresses that redirect to another URL. Anyone with the link can use it; no sign-in is required."
        actions={
          <Link href="/admin/short-links/new" className={buttonClassName("primary", "sm")}>
            Create Short Link
          </Link>
        }
      />
      <section className="box">
        <div className="box-title">Short Links ({links.length})</div>
        <ShortLinksList links={links.map((l) => ({ id: l.id, code: l.code, targetUrl: l.targetUrl, clicks: l.clicks }))} />
      </section>
    </div>
  );
}
