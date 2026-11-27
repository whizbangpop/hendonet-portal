"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TicketForm } from "@/app/components/TicketForm";
import { buttonClassName } from "@/app/components/ui/Button";

// The Request Support button on the home page. Opens the ticket form in a
// window with a title bar, so people can log a ticket without leaving Home.
export function GetHelpButton({
  categories,
  maxFiles,
  maxMb,
  className = "",
}: {
  categories: string[];
  maxFiles: number;
  maxMb: number;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [created, setCreated] = useState<number | null>(null);
  const [formKey, setFormKey] = useState(0);

  function open() {
    setCreated(null);
    setFormKey((k) => k + 1);
    dialog.current?.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === d) d.close();
    };
    d.addEventListener("click", onClick);
    return () => d.removeEventListener("click", onClick);
  }, []);

  return (
    <>
      <button type="button" onClick={open} className={buttonClassName("primary", "md", className)}>
        Request Support
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="get-help-title"
        className="m-auto max-h-[calc(100dvh-32px)] w-[min(620px,calc(100vw-24px))] overflow-y-auto border border-(--navy) bg-white p-0 text-(--ink) shadow-[3px_3px_0_#666666] backdrop:bg-(--overlay)"
      >
        <div className="box-title">
          <h2 id="get-help-title">{created ? "Support Request Logged" : "New Support Request"}</h2>
          <button
            type="button"
            onClick={close}
            className="h-[16px] w-[16px] cursor-pointer border border-[#666666] border-l-white border-t-white bg-[#e6e6e6] text-[10px] font-bold leading-none text-black"
            aria-label="Close"
          >
            X
          </button>
        </div>

        <div className="p-3">
          {created ? (
            <div className="space-y-3">
              <p className="msg-ok">
                Ticket <b>#{created}</b> has been created. A confirmation has been sent to your email address.
              </p>
              <p>You can follow progress and reply under My Tickets.</p>
              <div className="flex flex-wrap justify-end gap-2 border-t border-(--line) pt-2">
                <button type="button" onClick={close} className={buttonClassName("secondary")}>
                  Close
                </button>
                <Link href={`/tickets/${created}`} onClick={close} className={buttonClassName("primary")}>
                  View Ticket
                </Link>
              </div>
            </div>
          ) : (
            <TicketForm
              key={formKey}
              categories={categories}
              maxFiles={maxFiles}
              maxMb={maxMb}
              onCancel={close}
              onCreated={(n) => {
                setCreated(n);
                router.refresh();
              }}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
