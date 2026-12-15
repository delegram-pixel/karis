/**
 * Handle normalisation shared by the mention picker (client), the strategy
 * schema and the YouTube lookup (server). No server-only imports here.
 *
 * A handle is stored bare ("teammate"), never with a leading "@".
 */

const HANDLE = /^[a-z0-9._-]{2,64}$/i;

/** "@Name", "youtube.com/@name" and "  name " all become "name". */
export function normalizeHandle(raw: string) {
  return raw
    .trim()
    .replace(/^(https?:\/\/)?(www\.|m\.)?youtube\.com\//i, "")
    .replace(/^@+/, "")
    .replace(/[?#/].*$/, "")
    .trim();
}

export function isValidHandle(raw: string) {
  return HANDLE.test(normalizeHandle(raw));
}

/** Split "a, b, @c" or newline-separated input into unique bare handles. */
export function splitHandles(input: string | string[] | null | undefined) {
  if (!input) return [];
  const parts = Array.isArray(input) ? input : input.split(/[,\n]/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const handle = normalizeHandle(part);
    const key = handle.toLowerCase();
    if (!handle || seen.has(key)) continue;
    seen.add(key);
    out.push(handle);
  }
  return out;
}

export function formatHandles(handles: string[]) {
  return handles.join(", ");
}

/** True when the input is specific enough to resolve as a handle rather than search by name. */
export function looksLikeHandle(raw: string) {
  const value = raw.trim();
  if (!value || /\s/.test(value)) return false;
  return isValidHandle(value);
}

/** A YouTube channel returned by the picker. `handle` is null when YouTube has none. */
export type ChannelSuggestion = {
  channelId: string;
  title: string;
  handle: string | null;
  avatarUrl: string | null;
};

export type MentionSearchResult =
  | { ok: true; suggestions: ChannelSuggestion[] }
  | { ok: false; reason: "unconfigured" | "rate_limited" | "quota" | "failed"; message: string };

