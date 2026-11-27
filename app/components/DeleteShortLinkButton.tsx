"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteShortLinkButton({ linkId, code }: { linkId: string; code: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!window.confirm(`Delete the short link "${code}"? This cannot be undone.`)) {
      return;
    }

    setDeleting(true);
    const res = await fetch(`/api/short-links/${linkId}`, { method: "DELETE" });
    if (res.ok) {
      router.refresh();
    } else {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={deleting}
      className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-(--danger) underline disabled:cursor-default disabled:text-[#999999]"
    >
      {deleting ? "Deleting..." : "Delete"}
    </button>
  );
}
