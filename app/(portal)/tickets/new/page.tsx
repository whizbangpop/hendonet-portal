import { requireUser } from "@/lib/authz";
import { attachmentLimits } from "@/lib/attachments";
import { ticketCategories } from "@/lib/tickets";
import { PageHeader } from "@/app/components/PageHeader";
import { NewTicketPanel } from "./NewTicketPanel";

export const metadata = { title: "New Support Request" };

// A full-page version of the Get help dialog, for links and bookmarks
// (e.g. a "Get help" home link or a short link to /tickets/new).
export default async function NewTicketPage() {
  await requireUser("/tickets/new");
  const { maxFiles, maxBytes } = attachmentLimits();
  return (
    <div className="max-w-[700px] space-y-3">
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "My Tickets", href: "/tickets" }, { label: "New Support Request" }]}
        title="New Support Request"
        description="Complete the form below. You will receive a confirmation by email, and replies will appear under My Tickets."
      />
      <NewTicketPanel categories={ticketCategories()} maxFiles={maxFiles} maxMb={Math.round(maxBytes / 1024 / 1024)} />
    </div>
  );
}
