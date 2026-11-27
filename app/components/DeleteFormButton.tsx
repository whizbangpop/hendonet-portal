"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteFormButton({ formId, formTitle }: { formId: string; formTitle: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!window.confirm(`Delete "${formTitle}"? This also deletes all of its submissions. This cannot be undone.`)) {
      return;
    }

    setDeleting(true);
    const res = await fetch(`/api/forms/${formId}`, { method: "DELETE" });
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
