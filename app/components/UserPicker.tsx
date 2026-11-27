"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/app/components/ui/Input";

export type PickedUser = { id: string; email: string; name: string };

export function UserPicker({ onSelect }: { onSelect: (user: PickedUser | null) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PickedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PickedUser | null>(null);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (selected || query.trim().length === 0) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/directory/users?search=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error("Search failed");
        const users: PickedUser[] = await res.json();
        setResults(users);
        setOpen(true);
      } catch {
        setError("Couldn't search authentik. Check AUTHENTIK_URL and AUTHENTIK_API_TOKEN are set.");
        setResults([]);
      }
      setLoading(false);
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, selected]);

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-(--radius-sm) border border-(--control) bg-(--surface-raised) px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-(--ink)">{selected.name}</p>
          <p className="truncate text-xs text-(--ink-muted)">{selected.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setQuery("");
            onSelect(null);
          }}
          className="shrink-0 cursor-pointer border-none bg-transparent p-0 text-[11px] text-[#0033cc] underline"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Input
        label="User"
        placeholder="Type a name or email address"
        value={query}
        onChange={(e) => {
          const value = e.target.value;
          setQuery(value);
          if (value.trim().length === 0) {
            setResults([]);
            setOpen(false);
          }
        }}
        onFocus={() => results.length > 0 && setOpen(true)}
      />
      {loading && <p className="mt-1 text-xs text-(--ink-muted)">Searching...</p>}
      {error && <p className="mt-1 text-xs text-(--danger)">{error}</p>}
      {open && results.length > 0 && (
        <ul className="absolute z-10 mt-1 w-full max-h-64 overflow-y-auto rounded-(--radius-sm) border border-(--control) bg-(--surface) shadow-(--shadow-lg)">
          {results.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => {
                  setSelected(user);
                  setOpen(false);
                  onSelect(user);
                }}
                className="block w-full px-3 py-2 text-left transition-colors hover:bg-(--ember-soft)"
              >
                <p className="truncate text-sm font-medium text-(--ink)">{user.name}</p>
                <p className="truncate text-xs text-(--ink-muted)">{user.email}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && !loading && !error && results.length === 0 && query.trim().length > 0 && (
        <p className="mt-1 text-xs text-(--ink-muted)">No matching users.</p>
      )}
    </div>
  );
}
