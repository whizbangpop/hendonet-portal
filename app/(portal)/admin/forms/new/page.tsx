import { PageHeader } from "@/app/components/PageHeader";
import { FormBuilder } from "@/app/components/FormBuilder";
import { ticketCategories } from "@/lib/tickets";

export const metadata = { title: "Create New Form" };

export default function NewFormPage() {
  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Form Admin", href: "/admin/forms" }, { label: "Create New Form" }]}
        title="Create New Form"
      />
      <FormBuilder mode="create" categories={ticketCategories()} />
    </div>
  );
}
