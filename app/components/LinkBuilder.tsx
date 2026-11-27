"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/Input";
import { Textarea } from "@/app/components/ui/Textarea";
import { Checkbox } from "@/app/components/ui/Checkbox";
import { GroupPicker, type PickedGroup } from "@/app/components/GroupPicker";
import { LinkIcon } from "@/app/components/LinkIcon";

export type LinkBuilderInitialValues = {
  name: string;
  description: string;
  href: string;
  icon: string;
  groups: PickedGroup[];
  openInNewTab: boolean;
  order: number;
};

const EMPTY_VALUES: LinkBuilderInitialValues = {
  name: "",
  description: "",
  href: "",
  icon: "",
  groups: [],
  openInNewTab: true,
  order: 0,
};

export function LinkBuilder({
  mode,
  linkId,
  initialValues,
}: {
  mode: "create" | "edit";
  linkId?: string;
  initialValues?: LinkBuilderInitialValues;
}) {
  const router = useRouter();
  const values = initialValues ?? EMPTY_VALUES;

  const [name, setName] = useState(values.name);
  const [description, setDescription] = useState(values.description);
  const [href, setHref] = useState(values.href);
  const [icon, setIcon] = useState(values.icon);
  const [groups, setGroups] = useState<PickedGroup[]>(values.groups);
  const [openInNewTab, setOpenInNewTab] = useState(values.openInNewTab);
  const [order, setOrder] = useState(values.order);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const body = {
      name,
      description,
      href,
      icon,
      groups: groups.map((g) => g.name),
      openInNewTab,
      ...(mode === "edit" ? { order } : {}),
    };
    const res = await fetch(mode === "create" ? "/api/links" : `/api/links/${linkId}`, {
      method: mode === "create" ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (res.ok) router.push("/admin/links");
  }

  return (
    <div className="box">
      <div className="box-title">{mode === "create" ? "New Home Link" : "Edit Home Link"}</div>
      <div className="box-body max-w-[640px] space-y-2">
      <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input
        label="Address"
        hint="A full URL (https://...) or a portal path such as /forms."
        value={href}
        onChange={(e) => setHref(e.target.value)}
      />
      <Textarea
        label="Description"
        hint="Optional. Shown in the Available Services table."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div>
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Input
              label="Icon"
                            value={icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </div>
          {icon.trim() && (
            <div className="flex h-[24px] w-[24px] shrink-0 items-center justify-center border border-(--line-strong) bg-(--header-bg)">
              <LinkIcon icon={icon} className="text-(--navy)" />
            </div>
          )}
        </div>
        <p className="mt-1 text-[11px] text-(--ink-muted)">
          Optional. A Font Awesome class (e.g. <code>fa-solid fa-house</code>) from{" "}
          <a
            href="https://fontawesome.com/search?ic=free"
            target="_blank"
            rel="noopener noreferrer"
                      >
            fontawesome.com
          </a>
          , or use a single Unicode glyph.
        </p>
      </div>
      <div>
        <label className="mb-1 block font-bold">Visible to</label>
        <GroupPicker value={groups} onChange={setGroups} />
      </div>
      <Checkbox
        label="Open in a new tab"
        checked={openInNewTab}
        onChange={(e) => setOpenInNewTab(e.target.checked)}
      />
      {mode === "edit" && (
        <Input
          label="Order"
          type="number"
          value={String(order)}
          onChange={(e) => setOrder(Number(e.target.value) || 0)}
        />
      )}
      </div>
      <div className="flex justify-end border-t border-(--line-strong) bg-(--surface-alt) p-2">
        <Button onClick={save} disabled={saving || !name || !href}>
          {saving ? "Saving..." : mode === "create" ? "Create Link" : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
