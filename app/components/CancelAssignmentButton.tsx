"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CancelAssignmentButton({ assignmentId }: { assignmentId: string }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);

  async function handleCancel() {
    if (!window.confirm("Cancel this assignment? The user will no longer be prompted to complete it.")) {
      return;
    }

    setCancelling(true);
    const res = await fetch(`/api/assignments/${assignmentId}`, { method: "DELETE" });
    if (res.ok) {
      router.refresh();
    } else {
      setCancelling(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCancel}
      disabled={cancelling}
      className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-(--danger) underline disabled:cursor-default disabled:text-[#999999]"
    >
      {cancelling ? "Cancelling..." : "Cancel"}
    </button>
  );
}
