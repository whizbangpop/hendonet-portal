import { PageHeader } from "@/app/components/PageHeader";
import { LinkBuilder } from "@/app/components/LinkBuilder";

export const metadata = { title: "Add Home Link" };

export default function NewLinkPage() {
  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader crumbs={[{ label: "Home", href: "/" }, { label: "Home Links", href: "/admin/links" }, { label: "Add Home Link" }]} title="Add Home Link" />
      <LinkBuilder mode="create" />
    </div>
  );
}
