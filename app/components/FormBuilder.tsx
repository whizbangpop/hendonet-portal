"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FormField, FieldType } from "@/lib/form-fields";
import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/Input";
import { Textarea } from "@/app/components/ui/Textarea";
import { Select } from "@/app/components/ui/Select";
import { Checkbox } from "@/app/components/ui/Checkbox";
import { PRIORITY_LABEL, TICKET_PRIORITIES, type TicketPriority } from "@/lib/ticket-meta";

const FIELD_TYPES: FieldType[] = ["text", "textarea", "number", "date", "select", "checkbox"];

export type FormBuilderInitialValues = {
  title: string;
  description: string;
  published: boolean;
  fields: FormField[];
  notifyEmail: string;
  notifyWebhookUrl: string;
  notifyOnSubmission: boolean;
  notifyOnApproval: boolean;
  notifyOnRejection: boolean;
  ticketEnabled: boolean;
  ticketPriority: TicketPriority;
  ticketCategory: string;
};

const EMPTY_VALUES: FormBuilderInitialValues = {
  title: "",
  description: "",
  published: false,
  fields: [],
  notifyEmail: "",
  notifyWebhookUrl: "",
  notifyOnSubmission: false,
  notifyOnApproval: false,
  notifyOnRejection: false,
  ticketEnabled: false,
  ticketPriority: "normal",
  ticketCategory: "",
};

export function FormBuilder({
  mode,
  formId,
  initialValues,
  categories = [],
  fixedFields,
}: {
  mode: "create" | "edit";
  formId?: string;
  initialValues?: FormBuilderInitialValues;
  categories?: string[];
  // Set for the built-in Update My Details form, whose fields come from
  // configuration and can't be edited here.
  fixedFields?: { label: string; source: string }[];
}) {
  const router = useRouter();
  const values = initialValues ?? EMPTY_VALUES;

  const [title, setTitle] = useState(values.title);
  const [description, setDescription] = useState(values.description);
  const [published, setPublished] = useState(values.published);
  const [fields, setFields] = useState<FormField[]>(values.fields);
  const [notifyEmail, setNotifyEmail] = useState(values.notifyEmail);
  const [notifyWebhookUrl, setNotifyWebhookUrl] = useState(values.notifyWebhookUrl);
  const [notifyOnSubmission, setNotifyOnSubmission] = useState(values.notifyOnSubmission);
  const [notifyOnApproval, setNotifyOnApproval] = useState(values.notifyOnApproval);
  const [notifyOnRejection, setNotifyOnRejection] = useState(values.notifyOnRejection);
  const [ticketEnabled, setTicketEnabled] = useState(values.ticketEnabled);
  const [ticketPriority, setTicketPriority] = useState<TicketPriority>(values.ticketPriority);
  const [ticketCategory, setTicketCategory] = useState(values.ticketCategory);
  const [optionsDraft, setOptionsDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(values.fields.map((f) => [f.id, f.options?.join(", ") ?? ""]))
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function addField() {
    setFields((f) => [
      ...f,
      { id: crypto.randomUUID(), label: "", type: "text", required: false },
    ]);
  }

  function updateField(id: string, patch: Partial<FormField>) {
    setFields((f) => f.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  }

  function removeField(id: string) {
    setFields((f) => f.filter((field) => field.id !== id));
  }

  async function save() {
    setSaving(true);
    const res = await fetch(mode === "create" ? "/api/forms" : `/api/forms/${formId}`, {
      method: mode === "create" ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description,
        published,
        fields,
        notifyEmail: notifyEmail.trim() || null,
        notifyWebhookUrl: notifyWebhookUrl.trim() || null,
        notifyOnSubmission,
        notifyOnApproval,
        notifyOnRejection,
        ticketEnabled,
        ticketPriority,
        ticketCategory: ticketCategory || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      router.push("/admin/forms");
      router.refresh();
    } else {
      setError("The form could not be saved. It must have a title and at least one field.");
    }
  }

  const cell = "min-h-[22px] w-full border border-(--control) bg-white px-1 py-0.5 text-[12px]";

  return (
    <div className="box">
      <div className="box-title">{mode === "create" ? "New Form" : "Edit Form"}</div>

      <div className="section-bar">General</div>
      <div className="max-w-[640px] space-y-2 p-2">
        <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <Textarea label="Description" hint="Optional. One sentence describing what the form is for." value={description} onChange={(e) => setDescription(e.target.value)} />
        <Select label="Visibility" value={published ? "public" : "assigned"} onChange={(e) => setPublished(e.target.value === "public")}>
          <option value="public">Public - listed for all signed-in users</option>
          <option value="assigned">Assigned only - available only to users it is assigned to</option>
        </Select>
      </div>

      {fixedFields ? (
        <>
          <div className="section-bar">Fields (set by configuration)</div>
          <table className="data-grid">
            <thead>
              <tr>
                <th>Detail</th>
                <th>Stored in authentik as</th>
              </tr>
            </thead>
            <tbody>
              {fixedFields.map((f) => (
                <tr key={f.source}>
                  <td className="font-bold">{f.label}</td>
                  <td className="font-mono">{f.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="p-2 text-[11px] text-(--ink-muted)">
            This is the built-in Update My Details form. Its fields are prefilled from authentik, and approving a request writes the changes back to authentik. Add custom
            attributes with the PROFILE_ATTRIBUTES setting.
          </p>
        </>
      ) : (
        <>
      <div className="section-bar flex items-center justify-between">
            <span>Fields ({fields.length})</span>
            <Button type="button" variant="secondary" size="sm" onClick={addField}>
              Add Field
            </Button>
          </div>
          {fields.length === 0 ? (
            <p className="p-2 text-(--ink-muted)">No fields defined. Use Add Field to create one.</p>
          ) : (
            <table className="data-grid">
              <thead>
                <tr>
                  <th className="w-px">#</th>
                  <th>Label</th>
                  <th className="w-[130px]">Type</th>
                  <th className="w-px">Required</th>
                  <th>Options (select only, comma-separated)</th>
                  <th className="w-px">Action</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((field, i) => (
                  <tr key={field.id}>
                    <td className="text-right">{i + 1}</td>
                    <td>
                      <input aria-label="Field label" className={cell} value={field.label} onChange={(e) => updateField(field.id, { label: e.target.value })} />
                    </td>
                    <td>
                      <select aria-label="Field type" className={cell} value={field.type} onChange={(e) => updateField(field.id, { type: e.target.value as FieldType })}>
                        {FIELD_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-center">
                      <input type="checkbox" aria-label="Required" checked={field.required} onChange={(e) => updateField(field.id, { required: e.target.checked })} />
                    </td>
                    <td>
                      {field.type === "select" ? (
                        <input
                          aria-label="Options"
                          className={cell}
                          value={optionsDraft[field.id] ?? field.options?.join(", ") ?? ""}
                          onChange={(e) => {
                            const text = e.target.value;
                            setOptionsDraft((d) => ({ ...d, [field.id]: text }));
                            updateField(field.id, { options: text.split(",").map((o) => o.trim()).filter(Boolean) });
                          }}
                        />
                      ) : (
                        <span className="text-(--ink-muted)">-</span>
                      )}
                    </td>
                    <td>
                      <button type="button" onClick={() => removeField(field.id)} className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-(--danger) underline">
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}

      <div className="section-bar">Notifications</div>
      <div className="max-w-[640px] space-y-2 p-2">
        <p className="text-(--ink-muted)">Send an email and/or call a webhook when submissions are received or reviewed.</p>
        <Input label="Notification email" type="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} />
        <Input label="Webhook URL" type="url" value={notifyWebhookUrl} onChange={(e) => setNotifyWebhookUrl(e.target.value)} />
        <div className="flex flex-wrap gap-4">
          <Checkbox label="New submission" checked={notifyOnSubmission} onChange={(e) => setNotifyOnSubmission(e.target.checked)} />
          <Checkbox label="Approved" checked={notifyOnApproval} onChange={(e) => setNotifyOnApproval(e.target.checked)} />
          <Checkbox label="Rejected" checked={notifyOnRejection} onChange={(e) => setNotifyOnRejection(e.target.checked)} />
        </div>
      </div>

      <div className="section-bar">Help Desk Integration</div>
      <div className="max-w-[640px] space-y-2 p-2">
        <p className="text-(--ink-muted)">
          Create a help desk ticket for each submission. When the submission is approved or rejected, the outcome is added to the ticket and emailed to the submitter.
        </p>
        <Checkbox label="Create a ticket for each submission" checked={ticketEnabled} onChange={(e) => setTicketEnabled(e.target.checked)} />
        {ticketEnabled && (
          <div className="grid gap-2 border border-(--line) bg-(--surface-alt) p-2 sm:grid-cols-2">
            <Select label="Ticket priority" value={ticketPriority} onChange={(e) => setTicketPriority(e.target.value as TicketPriority)}>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </Select>
            {categories.length > 0 && (
              <Select label="Ticket category" value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value)}>
                <option value="">-- None --</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-(--line-strong) bg-(--surface-alt) p-2">
        {error && <p className="msg-err">Error: {error}</p>}
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving || !title || (!fixedFields && fields.length === 0)}>
            {saving ? "Saving..." : mode === "create" ? "Create Form" : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
