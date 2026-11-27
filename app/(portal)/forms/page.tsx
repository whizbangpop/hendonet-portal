import Link from "next/link";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/app/components/PageHeader";

export const metadata = { title: "Forms" };

export default async function FormsListPage() {
  const session = await requireUser("/forms");
  const [forms, assigned] = await Promise.all([
    prisma.form.findMany({ where: { published: true }, orderBy: { createdAt: "desc" } }),
    prisma.formAssignment.findMany({
      where: { userId: session.user.id, completedAt: null },
      include: { form: { select: { id: true, title: true, description: true, published: true } } },
      orderBy: { assignedAt: "asc" },
    }),
  ]);
  const assignedIds = new Set(assigned.map((a) => a.form.id));

  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader crumbs={[{ label: "Home", href: "/" }, { label: "Forms" }]} title="Forms" description="Requests, applications and sign-ups." />

      <section className="box">
        <div className="box-title">Available Forms</div>
        {forms.length === 0 && assigned.length === 0 ? (
          <p className="box-body text-(--ink-muted)">There are no forms available.</p>
        ) : (
          <table className="data-grid">
            <thead>
              <tr>
                <th>Form</th>
                <th>Description</th>
                <th>Status</th>
                <th className="w-px">Action</th>
              </tr>
            </thead>
            <tbody>
              {[...assigned.filter((a) => !a.form.published).map((a) => a.form), ...forms].map((form) => (
                <tr key={form.id}>
                  <td className="font-bold">{form.title}</td>
                  <td>{form.description || "-"}</td>
                  <td>{assignedIds.has(form.id) ? <b className="text-(--flame-text)">Assigned to you</b> : "Optional"}</td>
                  <td className="whitespace-nowrap">
                    <Link href={`/forms/${form.id}`}>Open form</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
