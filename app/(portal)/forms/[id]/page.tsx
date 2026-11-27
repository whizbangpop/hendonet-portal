"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import type { FormField } from "@/lib/form-fields";
import { PageHeader } from "@/app/components/PageHeader";
import { Button } from "@/app/components/ui/Button";

export default function FormSubmitPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState<{ title: string; description?: string; fields: FormField[] } | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);

  useEffect(() => {
    fetch(`/api/forms/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("not available");
        return r.json();
      })
      .then((data) => setForm({ ...data, fields: JSON.parse(data.fields) }))
      .catch(() => setNotAvailable(true));
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const missing = form!.fields.filter((f) => f.required && !values[f.id]);
    if (missing.length > 0) {
      setError(`The following fields are required: ${missing.map((f) => f.label).join(", ")}.`);
      return;
    }

    const res = await fetch(`/api/forms/${id}/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: values }),
    });

    if (res.ok) setSubmitted(true);
    else setError("The form could not be submitted. Try again.");
  }

  const crumbs = [{ label: "Home", href: "/" }, { label: "Forms", href: "/forms" }];
  const input = "min-h-[22px] w-full border border-(--control) bg-white px-1 py-0.5 text-[12px] focus:outline focus:outline-1 focus:outline-(--navy)";

  if (!form) {
    return (
      <div className="max-w-[900px] space-y-3">
        <PageHeader crumbs={[...crumbs, { label: notAvailable ? "Not available" : "Loading..." }]} title={notAvailable ? "Form Not Available" : "Loading..."} />
        {notAvailable && (
          <p className="msg-err">Error: This form is not available. It may have been withdrawn, or it may only be available to users it has been assigned to.</p>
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
            <p className="msg-ok">Your submission has been received and is awaiting review. You will be notified of the outcome.</p>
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
            <Button type="submit">Submit</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
