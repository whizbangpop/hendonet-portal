"use client";

import { useRouter } from "next/navigation";
import { TicketForm } from "@/app/components/TicketForm";
import { cardClassName } from "@/app/components/ui/Card";

export function NewTicketPanel(props: { categories: string[]; maxFiles: number; maxMb: number }) {
  const router = useRouter();
  return (
    <div className={cardClassName}>
      <div className="box-title">Request Details</div>
      <div className="box-body">
      <TicketForm {...props} onCreated={(n) => router.push(`/tickets/${n}?new=1`)} onCancel={() => router.push("/tickets")} />
      </div>
    </div>
  );
}
