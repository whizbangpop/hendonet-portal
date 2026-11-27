"use client";

import { useState } from "react";
import Link from "next/link";
import { DeleteLinkButton } from "@/app/components/DeleteLinkButton";
import { LinkIcon } from "@/app/components/LinkIcon";

export type LinkListItem = {
  id: string;
  name: string;
  href: string;
  icon: string | null;
  groups: string;
};

export function LinksList({ links: initialLinks }: { links: LinkListItem[] }) {
  const [links, setLinks] = useState(initialLinks);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function persistOrder(ordered: LinkListItem[]) {
    const res = await fetch("/api/links/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: ordered.map((l) => l.id) }),
    });
    if (!res.ok) {
      setError(true);
      setLinks(initialLinks);
    }
  }

  function handleDrop(overId: string) {
    setDraggedId(null);
    setDragOverId(null);
    if (!draggedId || draggedId === overId) return;

    const fromIndex = links.findIndex((l) => l.id === draggedId);
    const toIndex = links.findIndex((l) => l.id === overId);
    if (fromIndex === -1 || toIndex === -1) return;

    const next = [...links];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setLinks(next);
    setError(false);
    persistOrder(next);
  }

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    if (to < 0 || to >= links.length) return;
    const next = [...links];
    const [moved] = next.splice(index, 1);
    next.splice(to, 0, moved);
    setLinks(next);
    setError(false);
    persistOrder(next);
  }

  if (links.length === 0) {
    return <p className="box-body text-(--ink-muted)">No home links have been created.</p>;
  }

  return (
    <>
      {error && <p className="msg-err m-2">Error: The new order could not be saved and has been reverted. Try again.</p>}
      <table className="data-grid">
        <thead>
          <tr>
            <th className="w-px">Order</th>
            <th>Name</th>
            <th>Address</th>
            <th>Visible To</th>
            <th className="w-px">Move</th>
            <th className="w-px">Actions</th>
          </tr>
        </thead>
        <tbody>
          {links.map((link, index) => {
            const groups: string[] = JSON.parse(link.groups || "[]");
            return (
              <tr
                key={link.id}
                draggable
                onDragStart={() => setDraggedId(link.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== link.id) setDragOverId(link.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(link.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`${dragOverId === link.id ? "outline outline-1 outline-(--navy)" : ""} ${draggedId === link.id ? "opacity-50" : ""}`}
              >
                <td className="cursor-grab text-right" title="Drag to reorder">
                  {index + 1}
                </td>
                <td className="font-bold">
                  {link.icon && <LinkIcon icon={link.icon} className="mr-1.5 text-(--navy)" />}
                  {link.name}
                </td>
                <td className="max-w-[280px] truncate font-mono text-[11px]">{link.href}</td>
                <td>{groups.length === 0 ? "All users" : groups.join(", ")}</td>
                <td className="whitespace-nowrap text-[11px]">
                  <button type="button" disabled={index === 0} onClick={() => move(index, -1)} className="cursor-pointer border-none bg-transparent p-0 text-[#0033cc] underline disabled:cursor-default disabled:text-[#999999] disabled:no-underline">
                    Up
                  </button>{" "}
                  <button
                    type="button"
                    disabled={index === links.length - 1}
                    onClick={() => move(index, 1)}
                    className="cursor-pointer border-none bg-transparent p-0 text-[#0033cc] underline disabled:cursor-default disabled:text-[#999999] disabled:no-underline"
                  >
                    Down
                  </button>
                </td>
                <td className="whitespace-nowrap">
                  <span className="flex items-center gap-2 text-[11px]">
                    <Link href={`/admin/links/${link.id}/edit`}>Edit</Link>
                    <DeleteLinkButton linkId={link.id} linkName={link.name} />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
