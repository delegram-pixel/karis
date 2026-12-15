"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { searchMentionChannels } from "@/server/actions/mentions";
import {
  formatHandles,
  isValidHandle,
  looksLikeHandle,
  normalizeHandle,
  splitHandles,
  type ChannelSuggestion,
} from "@/lib/mentions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Chip-style mention editor. Handles are stored bare and submitted through a
 * hidden input so the existing strategy schema keeps validating them.
 */
export function MentionPicker({
  name = "mentions",
  defaultValue = [],
}: {
  name?: string;
  defaultValue?: string[];
}) {
  const [handles, setHandles] = useState<string[]>(() => splitHandles(defaultValue));
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ChannelSuggestion[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, startTransition] = useTransition();
  const requestId = useRef(0);

  function accept(result: Awaited<ReturnType<typeof searchMentionChannels>>, mode: "handle" | "search") {
    if (!result.ok) {
      setSuggestions([]);
      setNote(result.message);
      return;
    }
    setSuggestions(result.suggestions);
    if (result.suggestions.length === 0) {
      setNote(
        mode === "search"
          ? "No channels found."
          : "No channel with that handle. Use Search to look one up by name.",
      );
    }
  }

  // Resolve handles as they are typed (1 quota unit per lookup).
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || !looksLikeHandle(q)) {
      setSuggestions([]);
      return;
    }

    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      setNote(null);
      try {
        const result = await searchMentionChannels(q, "handle");
        if (id !== requestId.current) return;
        accept(result, "handle");
      } catch {
        if (id === requestId.current) setNote("Channel lookup failed. Type the handle and press Enter.");
      } finally {
        if (id === requestId.current) setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
    // `accept` is stable enough for this effect; re-running on it would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  function searchByName() {
    const q = query.trim();
    if (q.length < 2) return;
    const id = ++requestId.current;
    setSearching(true);
    setNote(null);
    startTransition(async () => {
      try {
        const result = await searchMentionChannels(q, "search");
        if (id !== requestId.current) return;
        accept(result, "search");
      } catch {
        if (id === requestId.current) setNote("Channel search failed. Type the handle and press Enter.");
      } finally {
        if (id === requestId.current) setSearching(false);
      }
    });
  }

  function add(raw: string) {
    const handle = normalizeHandle(raw);
    if (!isValidHandle(handle)) {
      setNote("Use a handle like @name — letters, numbers, dot, dash or underscore.");
      return;
    }
    setHandles((prev) =>
      prev.some((h) => h.toLowerCase() === handle.toLowerCase()) ? prev : [...prev, handle],
    );
    setQuery("");
    setSuggestions([]);
    setNote(null);
  }

  function remove(handle: string) {
    setHandles((prev) => prev.filter((h) => h !== handle));
  }

  const busy = searching || pending;

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={formatHandles(handles)} />

      {handles.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {handles.map((handle) => (
            <li
              key={handle}
              className="flex items-center gap-1 rounded-xs border border-line bg-ink-800 py-0.5 pl-2 pr-1 font-mono text-[10px] text-bone"
            >
              @{handle}
              <button
                type="button"
                onClick={() => remove(handle)}
                aria-label={`Remove @${handle}`}
                className="grid size-4 place-items-center rounded-xs text-ash-500 hover:bg-ink-750 hover:text-bone"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <Input
          id="mentions"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (looksLikeHandle(query)) add(query);
            else searchByName();
          }}
          placeholder="@handle or channel name"
          autoComplete="off"
          spellCheck={false}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={searchByName}
          disabled={query.trim().length < 2 || busy}
          className="shrink-0"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.08em]">
            {busy ? "Searching" : "Search"}
          </span>
        </Button>
      </div>

      {suggestions.length > 0 && (
        <ul className="divide-y divide-line rounded-xs border border-line bg-ink-850">
          {suggestions.map((suggestion) => (
            <li key={suggestion.channelId}>
              <button
                type="button"
                onClick={() =>
                  suggestion.handle
                    ? add(suggestion.handle)
                    : setNote(`${suggestion.title} has no @handle, so it cannot be tagged.`)
                }
                className="flex w-full items-center gap-2 px-2 py-1.5 text-left hover:bg-ink-800"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-ink-800 font-mono text-[9px] text-ash-400">
                  {suggestion.title.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-sm text-bone">{suggestion.title}</span>
                  <span className="block font-mono text-[10px] text-ash-600">
                    {suggestion.handle ?? "no handle"}
                  </span>
                </span>
                {suggestion.handle && (
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-lime-400">add</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {note && (
        <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">{note}</p>
      )}
      <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">
        typed handles are accepted without verification · no handle ever enters the post body
      </p>
    </div>
  );
}
