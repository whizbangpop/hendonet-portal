import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/app/components/PageHeader";
import { ShortLinkBuilder } from "@/app/components/ShortLinkBuilder";

export const metadata = { title: "Edit Short Link" };

export default async function EditShortLinkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const link = await prisma.shortLink.findUnique({ where: { id } });
  if (!link) notFound();

  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Short Links", href: "/admin/short-links" }, { label: link.code }]}
        title="Edit Short Link"
      />
      <ShortLinkBuilder mode="edit" linkId={id} initialValues={{ targetUrl: link.targetUrl, code: link.code }} />
    </div>
  );
}
