"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { FormField } from "@/lib/form-fields";
import { PageHeader } from "@/app/components/PageHeader";
import { Button } from "@/app/components/ui/Button";

export default function FormSubmitPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<{
    title: string;
    description?: string;
    kind?: string;
    fields: (FormField & { hint?: string })[];
    prefill?: Record<string, string>;
  } | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    fetch(`/api/forms/${id}`)
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (!r.ok || !data) {
          if (r.status === 404 || r.status === 403) throw new Error("");
          // Not one of our own errors (e.g. a proxy replaced the response):
          // say so, with the status, rather than blaming the form.
          throw new Error(data?.prefillError ?? data?.error ?? `The server returned an unexpected response (HTTP ${r.status}). Try again; if it keeps happening, contact the help desk.`);
        }
        return data;
      })
      .then((data) => {
        setForm({ ...data, fields: JSON.parse(data.fields) });
        // Update My Details starts from what authentik holds now.
        if (data.kind === "profile" && data.prefill) setValues(data.prefill);
      })
      .catch((err: Error) => setNotAvailable(err.message || "default"));
  }, [id]);

  const isProfile = form?.kind === "profile";
  const changedIds = isProfile ? form!.fields.filter((f) => (values[f.id] ?? "") !== (form!.prefill?.[f.id] ?? "")).map((f) => f.id) : [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const missing = form!.fields.filter((f) => f.required && !values[f.id]);
    if (missing.length > 0) {
      setError(`The following fields are required: ${missing.map((f) => f.label).join(", ")}.`);
      return;
    }

    if (isProfile && changedIds.length === 0) {
      setError("Nothing has changed. Edit at least one detail before submitting.");
      return;
    }

    setSending(true);
    const res = await fetch(`/api/forms/${id}/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: values }),
    }).catch(() => null);
    setSending(false);

    if (res?.ok) setSubmitted(true);
    else {
      const json = await res?.json().catch(() => ({}));
      setError(json?.error ?? "The form could not be submitted. Try again.");
    }
  }

  const crumbs = [{ label: "Home", href: "/" }, { label: "Forms", href: "/forms" }];
  const input = "min-h-[22px] w-full border border-(--control) bg-white px-1 py-0.5 text-[12px] focus:outline focus:outline-1 focus:outline-(--navy)";

  if (!form) {
    return (
      <div className="max-w-[900px] space-y-3">
        <PageHeader crumbs={[...crumbs, { label: notAvailable ? "Not available" : "Loading..." }]} title={notAvailable ? "Form Not Available" : "Loading..."} />
        {notAvailable && (
          <p className="msg-err">
            Error:{" "}
            {notAvailable === "default"
              ? "This form is not available. It may have been withdrawn, or it may only be available to users it has been assigned to."
              : notAvailable}
          </p>
        )}
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="max-w-[900px] space-y-3">
        <PageHeader crumbs={[...crumbs, { label: form.title }]} title={form.title} />
        <div className="box">
          <div className="box-title">Submission Received</div>
          <div className="box-body space-y-2">
            <p className="msg-ok">
              {isProfile
                ? "Your request has been received and is awaiting approval. When it is approved, your account will be updated automatically and you will be emailed a summary of the changes."
                : "Your submission has been received and is awaiting review. You will be notified of the outcome."}
            </p>
            {isProfile && <p>You can follow the request under My Tickets.</p>}
            <div className="flex justify-end gap-2 border-t border-(--line) pt-2">
              <Button variant="secondary" onClick={() => router.push("/forms")}>
                Return to Forms
              </Button>
              <Button onClick={() => router.push("/")}>Return to Home</Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isProfile) {
    return (
      <div className="max-w-[900px] space-y-3">
        <PageHeader crumbs={[...crumbs, { label: form.title }]} title={form.title} description={form.description} />

        <p className="msg-info">
          Your current details have been loaded from your account. Change the values you want updated and submit the request. An administrator will review it; once
          approved, your account is updated automatically and you are emailed a summary of the changes.
        </p>

        <form onSubmit={handleSubmit} className="box" noValidate>
          <div className="box-title">Account Details</div>
          <table className="data-grid">
            <thead>
              <tr>
                <th className="w-[180px]">Detail</th>
                <th className="w-[35%]">Current Value</th>
                <th>New Value</th>
              </tr>
            </thead>
            <tbody>
              {form.fields.map((field) => {
                const changed = changedIds.includes(field.id);
                return (
                  <tr key={field.id}>
                    <td className="pt-[6px]!">
                      <label htmlFor={`f-${field.id}`} className="font-bold">
                        {field.required && <span className="text-(--danger)">* </span>}
                        {field.label}
                      </label>
                    </td>
                    <td className="pt-[6px]! break-all text-(--ink-muted)">{form.prefill?.[field.id] || "(blank)"}</td>
                    <td className={changed ? "bg-(--flame-soft)!" : ""}>
                      <input
                        id={`f-${field.id}`}
                        type={field.id === "email" ? "email" : "text"}
                        autoComplete={field.id === "name" ? "name" : field.id === "email" ? "email" : "off"}
                        className={`${input} ${changed ? "border-[#cc9900]" : ""}`}
                        value={values[field.id] ?? ""}
                        maxLength={500}
                        onChange={(e) => setValues((v) => ({ ...v, [field.id]: e.target.value }))}
                      />
                      {field.hint && <div className="mt-0.5 text-[10px] text-(--ink-muted)">{field.hint}</div>}
                      {changed && <div className="mt-0.5 text-[10px] font-bold text-(--flame-text)">Changed</div>}
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td className="pt-[6px]! font-bold">Username</td>
                <td colSpan={2} className="pt-[6px]! text-(--ink-muted)">
                  Usernames cannot be changed. Contact the help desk if yours is wrong.
                </td>
              </tr>
            </tbody>
          </table>
          <div className="space-y-2 p-2">
            {error && <p className="msg-err">Error: {error}</p>}
            <div className="flex items-center justify-between gap-2 border-t border-(--line) pt-2">
              <span className="text-[11px] text-(--ink-muted)">
                {changedIds.length === 0 ? "No changes made." : `${changedIds.length} detail${changedIds.length === 1 ? "" : "s"} changed.`}
              </span>
              <span className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => router.push("/")}>
                  Cancel
                </Button>
                <Button type="submit" disabled={sending || changedIds.length === 0}>
                  {sending ? "Submitting..." : "Submit for Approval"}
                </Button>
              </span>
            </div>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-[900px] space-y-3">
      <PageHeader crumbs={[...crumbs, { label: form.title }]} title={form.title} description={form.description} />

      <form onSubmit={handleSubmit} className="box" noValidate>
        <div className="box-title">Form Details</div>
        <div className="box-body">
          {form.fields.map((field) => (
            <div key={field.id} className="grid grid-cols-1 gap-1 py-1 sm:grid-cols-[200px_1fr] sm:gap-2">
              <label htmlFor={`f-${field.id}`} className="pt-[3px] sm:text-right">
                {field.required && <span className="font-bold text-(--danger)">* </span>}
                {field.label}:
              </label>
              <div>
                {field.type === "textarea" ? (
                  <textarea
                    id={`f-${field.id}`}
                    className={`${input} min-h-24 resize-y`}
                    onChange={(e) => setValues((v) => ({ ...v, [field.id]: e.target.value }))}
                  />
                ) : field.type === "select" ? (
                  <select id={`f-${field.id}`} className={`${input} sm:w-72`} onChange={(e) => setValues((v) => ({ ...v, [field.id]: e.target.value }))}>
                    <option value="">-- Select --</option>
                    {field.options?.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : field.type === "checkbox" ? (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 pt-[3px]">
                    <input
                      id={`f-${field.id}`}
                      type="checkbox"
                      checked={values[field.id] === "true"}
                      onChange={(e) => setValues((v) => ({ ...v, [field.id]: e.target.checked ? "true" : "false" }))}
                    />
                    Yes
                  </label>
                ) : (
                  <input
                    id={`f-${field.id}`}
                    type={field.type}
                    className={`${input} ${field.type === "date" || field.type === "number" ? "sm:w-48" : ""}`}
                    onChange={(e) => setValues((v) => ({ ...v, [field.id]: e.target.value }))}
                  />
                )}
              </div>
            </div>
          ))}

          <p className="mt-1 text-[10px] text-(--ink-muted)">
            <span className="font-bold text-(--danger)">*</span> Required field
          </p>
          {error && <p className="msg-err mt-2">Error: {error}</p>}

          <div className="mt-2 flex justify-end gap-2 border-t border-(--line) pt-2">
            <Button type="button" variant="secondary" onClick={() => router.push("/forms")}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending}>{sending ? "Submitting..." : "Submit"}</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
