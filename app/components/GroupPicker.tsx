"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/app/components/ui/Input";
import { Badge } from "@/app/components/ui/Badge";

export type PickedGroup = { id: string; name: string; friendlyName: string };

export function GroupPicker({
  value,
  onChange,
}: {
  value: PickedGroup[];
  onChange: (groups: PickedGroup[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PickedGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (query.trim().length === 0) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/directory/groups?search=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error("Search failed");
        const groups: PickedGroup[] = await res.json();
        setResults(groups);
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
  }, [query]);

  function add(group: PickedGroup) {
    if (value.some((g) => g.id === group.id)) return;
    onChange([...value, group]);
    setQuery("");
    setResults([]);
    setOpen(false);
  }

  function remove(id: string) {
    onChange(value.filter((g) => g.id !== id));
  }

  const availableResults = results.filter((r) => !value.some((g) => g.id === r.id));

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((g) => (
            <Badge key={g.id} tone="neutral" className="gap-1.5">
              {g.friendlyName}
              <button
                type="button"
                onClick={() => remove(g.id)}
                aria-label={`Remove ${g.friendlyName}`}
                className="cursor-pointer font-bold hover:text-(--danger)"
              >
                ×
              </button>
            </Badge>
          ))}
        </div>
      )}
      <div className="relative">
        <Input
          placeholder="Type to search groups"
          hint="Leave empty to show the link to all users."
          value={query}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            if (v.trim().length === 0) {
              setResults([]);
              setOpen(false);
            }
          }}
          onFocus={() => availableResults.length > 0 && setOpen(true)}
        />
        {loading && <p className="mt-1 text-xs text-(--ink-muted)">Searching...</p>}
        {error && <p className="mt-1 text-xs text-(--danger)">{error}</p>}
        {open && availableResults.length > 0 && (
          <ul className="absolute z-10 mt-1 w-full max-h-64 overflow-y-auto rounded-(--radius-sm) border border-(--control) bg-(--surface) shadow-(--shadow-lg)">
            {availableResults.map((group) => (
              <li key={group.id}>
                <button
                  type="button"
                  onClick={() => add(group)}
                  className="block w-full px-3 py-2 text-left transition-colors hover:bg-(--ember-soft)"
                >
                  <p className="truncate text-sm font-medium text-(--ink)">{group.friendlyName}</p>
                  {group.name !== group.friendlyName && (
                    <p className="truncate text-xs text-(--ink-muted)">{group.name}</p>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && !loading && !error && availableResults.length === 0 && query.trim().length > 0 && (
          <p className="mt-1 text-xs text-(--ink-muted)">No matching groups.</p>
        )}
      </div>
    </div>
  );
}
