import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/app/components/PageHeader";
import { LinkBuilder } from "@/app/components/LinkBuilder";

export const metadata = { title: "Edit Home Link" };

export default async function EditLinkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const link = await prisma.homeLink.findUnique({ where: { id } });
  if (!link) notFound();

  const groupNames: string[] = JSON.parse(link.groups || "[]");

  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader crumbs={[{ label: "Home", href: "/" }, { label: "Home Links", href: "/admin/links" }, { label: link.name }]} title="Edit Home Link" />
      <LinkBuilder
        mode="edit"
        linkId={id}
        initialValues={{
          name: link.name,
          description: link.description ?? "",
          href: link.href,
          icon: link.icon ?? "",
          groups: groupNames.map((name) => ({ id: name, name, friendlyName: name })),
          openInNewTab: link.openInNewTab,
          order: link.order,
        }}
      />
    </div>
  );
}
