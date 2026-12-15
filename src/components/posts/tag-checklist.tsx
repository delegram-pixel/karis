"use client";

import { useState } from "react";

/**
 * The intended mentions, kept out of the post body. YouTube only links a
 * mention when it is picked from the composer's own dropdown, so the useful
 * affordance is copying the bare handle to paste after typing "@".
 */
export function TagChecklist({ handles }: { handles: string[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  if (handles.length === 0) return null;

  async function copy(handle: string) {
    try {
      await navigator.clipboard.writeText(handle);
      setCopied(handle);
      setTimeout(() => setCopied((current) => (current === handle ? null : current)), 2000);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="mt-3 border border-line bg-ink-850 p-3">
      <p className="text-body-sm text-bone">Tag these channels after pasting</p>
      <p className="mt-1 text-body-sm text-ash-500">
        YouTube only links a mention picked from its dropdown. In the composer, type{" "}
        <span className="font-mono text-ash-300">@</span>, paste a handle below, then choose the channel.
      </p>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {handles.map((handle) => (
          <li key={handle}>
            <button
              type="button"
              onClick={() => copy(handle)}
              title="Copy handle without the @"
              className="flex items-center gap-1.5 rounded-xs border border-line bg-ink-800 px-2 py-1 hover:border-line-strong"
            >
              <span className="font-mono text-[10px] text-bone">@{handle}</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ash-500">
                {copied === handle ? "copied" : "copy"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
