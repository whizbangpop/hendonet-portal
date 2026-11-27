import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/app/components/PageHeader";
import { formatDateTime } from "@/lib/format";
import { Card } from "@/app/components/ui/Card";
import { Badge } from "@/app/components/ui/Badge";
import { AssignmentForm } from "@/app/components/AssignmentForm";
import { CancelAssignmentButton } from "@/app/components/CancelAssignmentButton";

export const metadata = { title: "Form Assignments" };

export default async function FormAssignmentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const form = await prisma.form.findUnique({ where: { id } });
  if (!form) notFound();

  const assignments = await prisma.formAssignment.findMany({
    where: { formId: id },
    orderBy: { assignedAt: "desc" },
  });

  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Form Admin", href: "/admin/forms" },
          { label: form.title, href: `/admin/forms/${id}/submissions` },
          { label: "Assignments" },
        ]}
        title={`Assignments: ${form.title}`}
        description="Assigned users are notified by email, and the form is listed under Action Required on their Home page."
      />

      <Card title="Assign Form to User">
        <AssignmentForm formId={id} />
      </Card>

      <section className="box">
        <div className="box-title">Current Assignments ({assignments.length})</div>
        {assignments.length === 0 ? (
          <p className="box-body text-(--ink-muted)">This form has not been assigned to any users.</p>
        ) : (
          <table className="data-grid">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Assigned</th>
                <th>Completed</th>
                <th>Status</th>
                <th className="w-px">Action</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id}>
                  <td className="font-bold">{a.userName ?? a.userId}</td>
                  <td>{a.userEmail}</td>
                  <td className="whitespace-nowrap">{formatDateTime(a.assignedAt)}</td>
                  <td className="whitespace-nowrap">{a.completedAt ? formatDateTime(a.completedAt) : "-"}</td>
                  <td>
                    <Badge tone={a.completedAt ? "success" : "warning"}>{a.completedAt ? "COMPLETED" : "OUTSTANDING"}</Badge>
                  </td>
                  <td className="whitespace-nowrap">{a.completedAt ? "-" : <CancelAssignmentButton assignmentId={a.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
