"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPicker, type PickedUser } from "@/app/components/UserPicker";
import { Button } from "@/app/components/ui/Button";

export function AssignmentForm({ formId }: { formId: string }) {
  const router = useRouter();
  const [user, setUser] = useState<PickedUser | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function assign() {
    if (!user) return;
    setAssigning(true);
    setError(null);

    const res = await fetch(`/api/forms/${formId}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: user.id, userEmail: user.email, userName: user.name }),
    });

    setAssigning(false);
    if (res.ok) {
      setUser(null);
      router.refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "The form could not be assigned.");
    }
  }

  return (
    <div className="space-y-2">
      <UserPicker onSelect={setUser} />
      {error && <p className="msg-err">Error: {error}</p>}
      <div className="flex justify-end border-t border-(--line) pt-2">
        <Button onClick={assign} disabled={!user || assigning}>
          {assigning ? "Assigning..." : "Assign Form"}
        </Button>
      </div>
    </div>
  );
}
