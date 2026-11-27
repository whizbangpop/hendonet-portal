"use client";

import { useState } from "react";
import Link from "next/link";
import { DeleteShortLinkButton } from "@/app/components/DeleteShortLinkButton";

export type ShortLinkListItem = {
  id: string;
  code: string;
  targetUrl: string;
  clicks: number;
};

export function ShortLinksList({ links }: { links: ShortLinkListItem[] }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function shortUrlFor(code: string) {
    if (typeof window === "undefined") return `/s/${code}`;
    return `${window.location.origin}/s/${code}`;
  }

  async function copy(id: string, code: string) {
    await navigator.clipboard.writeText(shortUrlFor(code));
    setCopiedId(id);
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
  }

  if (links.length === 0) {
    return <p className="box-body text-(--ink-muted)">No short links have been created.</p>;
  }

  return (
    <table className="data-grid">
      <thead>
        <tr>
          <th>Short Link</th>
          <th>Redirects To</th>
          <th className="w-px">Clicks</th>
          <th className="w-px">Actions</th>
        </tr>
      </thead>
      <tbody>
        {links.map((link) => (
          <tr key={link.id}>
            <td className="whitespace-nowrap font-mono">/s/{link.code}</td>
            <td className="max-w-[420px] truncate">
              <a href={link.targetUrl} target="_blank" rel="noopener noreferrer">
                {link.targetUrl}
              </a>
            </td>
            <td className="text-right">{link.clicks}</td>
            <td className="whitespace-nowrap">
              <span className="flex items-center gap-2 text-[11px]">
                <button type="button" onClick={() => copy(link.id, link.code)} className="btn btn-sm">
                  {copiedId === link.id ? "Copied" : "Copy URL"}
                </button>
                <Link href={`/admin/short-links/${link.id}/edit`}>Edit</Link>
                <DeleteShortLinkButton linkId={link.id} code={link.code} />
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
