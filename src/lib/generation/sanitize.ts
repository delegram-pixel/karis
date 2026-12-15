/**
 * Post-processing for model output. Pure functions — unit tested in tests/.
 * The model is never trusted to follow formatting rules by itself.
 */

export type SanitizeOptions = {
  hashtags: string[];
  maxChars: number;
};

export type SanitizeResult =
  | { ok: true; content: string; issues: string[] }
  | { ok: false; reason: string };

const FENCE = /```[a-zA-Z]*\n?/g;
const HEADING = /^#{1,6}\s+/gm;
const MENTION = /@([A-Za-z0-9._-]{2,64})/g;

export function sanitizePost(raw: string, opts: SanitizeOptions): SanitizeResult {
  const issues: string[] = [];

  let text = raw
    .replace(FENCE, "")
    .replace(/^\s*(Here'?s|Here is)[^\n]*:\s*\n/i, "")
    .replace(HEADING, "")
    .replace(/\*\*/g, "")
    .replace(/\r\n/g, "\n")
    .trim();

  // Collapse runs of blank lines (models love three).
  text = text.replace(/\n{3,}/g, "\n\n");

  // Pasted @handles never become linked mentions on YouTube — only handles
  // picked from its composer dropdown do. Keep the body clean; the strategy's
  // mention list travels with the post as publishing metadata instead.
  const found: string[] = [];
  text = text.replace(MENTION, (_match, handle: string) => {
    found.push(handle);
    return "";
  });
  if (found.length) issues.push(`moved @mentions out of the body: ${found.join(", ")}`);

  // Normalise hashtags: drop invented ones, enforce the user's set exactly once.
  const wanted = opts.hashtags.map((h) => h.replace(/^#+/, "").toLowerCase());
  const wantedSet = new Set(wanted);
  const present: string[] = [];
  text = text.replace(/#([A-Za-z0-9_]{2,40})/g, (_match, tag: string) => {
    const t = tag.toLowerCase();
    if (!wantedSet.has(t)) {
      issues.push(`removed hashtag #${tag}`);
      return "";
    }
    if (!present.includes(t)) present.push(t);
    return "";
  });

  const missing = wanted.filter((h) => !present.includes(h));
  if (missing.length) issues.push(`appended hashtags: ${missing.join(", ")}`);

  text = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  if (!text) return { ok: false, reason: "The model returned no usable text." };

  const tagLine = wanted.length ? wanted.map((h) => `#${h}`).join(" ") : "";
  const withTags = tagLine ? `${text}\n\n${tagLine}` : text;

  if (withTags.length > opts.maxChars) {
    return {
      ok: false,
      reason: `Generated post is ${withTags.length} characters (limit ${opts.maxChars}).`,
    };
  }
  if (!/[a-zA-Z]/.test(text)) return { ok: false, reason: "The model returned no readable text." };

  return { ok: true, content: withTags, issues };
}

/** Rough near-duplicate detection: 5-word shingles, Jaccard similarity. */
export function similarity(a: string, b: string) {
  const shingles = (s: string) => {
    const words = s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    const set = new Set<string>();
    for (let i = 0; i + 5 <= words.length; i++) set.add(words.slice(i, i + 5).join(" "));
    return set;
  };

  const A = shingles(a);
  const B = shingles(b);
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const s of A) if (B.has(s)) shared++;
  return shared / (A.size + B.size - shared);
}

export function isTooSimilar(candidate: string, recent: string[], threshold = 0.5) {
  return recent.some((post) => similarity(candidate, post) > threshold);
}
