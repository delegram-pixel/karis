import { describe, expect, it } from "vitest";
import { isTooSimilar, sanitizePost, similarity } from "@/lib/generation/sanitize";

const opts = { hashtags: ["buildinpublic", "shipping"], mentions: ["teammate"], maxChars: 1000 };

describe("sanitizePost", () => {
  it("strips markdown scaffolding", () => {
    const result = sanitizePost("```text\n## Heading\n**Bold** claim here.\n```", opts);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.content).not.toContain("```");
    expect(result.content).not.toContain("##");
    expect(result.content).not.toContain("**");
    expect(result.content).toContain("Bold claim here.");
  });

  it("appends the strategy hashtags exactly once, in order", () => {
    const result = sanitizePost("We shipped the thing today.", opts);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.content.endsWith("#buildinpublic #shipping")).toBe(true);
    expect(result.content.match(/#buildinpublic/g)).toHaveLength(1);
  });

  it("removes hashtags the strategy did not authorise", () => {
    const result = sanitizePost("We shipped it. #random #buildinpublic", opts);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.content).not.toContain("#random");
    expect(result.content).toContain("#buildinpublic #shipping");
  });

  it("removes unapproved @mentions but keeps allowed ones", () => {
    const result = sanitizePost("Thanks @teammate and @stranger for the help.", opts);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.content).toContain("@teammate");
    expect(result.content).not.toContain("@stranger");
    expect(result.issues.join(" ")).toContain("stranger");
  });

  it("rejects content over the character budget", () => {
    const result = sanitizePost("word ".repeat(300), { ...opts, maxChars: 200 });
    expect(result.ok).toBe(false);
  });

  it("rejects empty or unreadable output", () => {
    expect(sanitizePost("   \n\n  ", opts).ok).toBe(false);
    expect(sanitizePost("#buildinpublic", opts).ok).toBe(false);
  });
});

describe("similarity", () => {
  it("scores an identical post as 1", () => {
    const text = "We shipped a small change that makes the editor feel instant.";
    expect(similarity(text, text)).toBe(1);
  });

  it("flags near-duplicates", () => {
    const a = "We shipped a small change that makes the editor feel instant for everyone.";
    const b = "We shipped a small change that makes the editor feel instant for every user.";
    expect(isTooSimilar(b, [a], 0.5)).toBe(true);
  });

  it("does not flag unrelated posts", () => {
    const a = "We shipped a small change that makes the editor feel instant for everyone.";
    const b = "Here is the schedule for next week's community call and what to bring.";
    expect(isTooSimilar(b, [a], 0.5)).toBe(false);
  });
});
