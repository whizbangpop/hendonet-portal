import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { parseFields } from "@/lib/form-fields";
import { ticketCategories } from "@/lib/tickets";
import { isPriority } from "@/lib/ticket-meta";
import { PageHeader } from "@/app/components/PageHeader";
import { FormBuilder } from "@/app/components/FormBuilder";
import { profileFields } from "@/lib/profile";

export const metadata = { title: "Edit Form" };

export default async function EditFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) notFound();

  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Form Admin", href: "/admin/forms" }, { label: form.title }]}
        title="Edit Form"
      />
      <FormBuilder
        mode="edit"
        formId={id}
        categories={ticketCategories()}
        fixedFields={
          form.kind === "profile"
            ? profileFields().map((f) => ({ label: f.label, source: f.target.startsWith("attr:") ? `attributes.${f.target.slice(5)}` : f.target }))
            : undefined
        }
        initialValues={{
          title: form.title,
          description: form.description ?? "",
          published: form.published,
          fields: parseFields(form.fields),
          notifyEmail: form.notifyEmail ?? "",
          notifyWebhookUrl: form.notifyWebhookUrl ?? "",
          notifyOnSubmission: form.notifyOnSubmission,
          notifyOnApproval: form.notifyOnApproval,
          notifyOnRejection: form.notifyOnRejection,
          ticketEnabled: form.ticketEnabled,
          ticketPriority: isPriority(form.ticketPriority) ? form.ticketPriority : "normal",
          ticketCategory: form.ticketCategory ?? "",
        }}
      />
    </div>
  );
}
