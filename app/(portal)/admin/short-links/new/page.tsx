import { PageHeader } from "@/app/components/PageHeader";
import { ShortLinkBuilder } from "@/app/components/ShortLinkBuilder";

export const metadata = { title: "Create Short Link" };

export default function NewShortLinkPage() {
  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Short Links", href: "/admin/short-links" }, { label: "Create Short Link" }]}
        title="Create Short Link"
      />
      <ShortLinkBuilder mode="create" />
    </div>
  );
}
