"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/Input";

export type ShortLinkBuilderInitialValues = {
  targetUrl: string;
  code: string;
};

const EMPTY_VALUES: ShortLinkBuilderInitialValues = { targetUrl: "", code: "" };

export function ShortLinkBuilder({
  mode,
  linkId,
  initialValues,
}: {
  mode: "create" | "edit";
  linkId?: string;
  initialValues?: ShortLinkBuilderInitialValues;
}) {
  const router = useRouter();
  const values = initialValues ?? EMPTY_VALUES;

  const [targetUrl, setTargetUrl] = useState(values.targetUrl);
  const [code, setCode] = useState(values.code);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const body = { targetUrl, code: code.trim() || undefined };
    const res = await fetch(mode === "create" ? "/api/short-links" : `/api/short-links/${linkId}`, {
      method: mode === "create" ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (res.ok) {
      router.push("/admin/short-links");
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "The short link could not be saved.");
    }
  }

  return (
    <div className="box">
      <div className="box-title">{mode === "create" ? "New Short Link" : "Edit Short Link"}</div>
      <div className="box-body max-w-[640px] space-y-2">
      <Input
        label="Destination URL"
        type="url"
                value={targetUrl}
        onChange={(e) => setTargetUrl(e.target.value)}
      />
      <Input
        label="Short code"
        hint="Optional. Leave blank to generate a random code."
        prefix="/s/"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        error={error ?? undefined}
      />
      </div>
      <div className="flex justify-end border-t border-(--line-strong) bg-(--surface-alt) p-2">
        <Button onClick={save} disabled={saving || !targetUrl}>
          {saving ? "Saving..." : mode === "create" ? "Create Short Link" : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
