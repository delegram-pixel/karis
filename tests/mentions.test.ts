import { describe, expect, it } from "vitest";
import {
  formatHandles,
  isValidHandle,
  looksLikeHandle,
  normalizeHandle,
  splitHandles,
} from "@/lib/mentions";

describe("normalizeHandle", () => {
  it("strips the @ and whitespace", () => {
    expect(normalizeHandle("  @Teammate ")).toBe("Teammate");
  });

  it("extracts a handle from a channel URL", () => {
    expect(normalizeHandle("https://www.youtube.com/@launch_notes?si=abc")).toBe("launch_notes");
    expect(normalizeHandle("youtube.com/@launch.notes")).toBe("launch.notes");
  });

  it("leaves a bare handle alone", () => {
    expect(normalizeHandle("build-in-public")).toBe("build-in-public");
  });
});

describe("splitHandles", () => {
  it("splits commas and newlines, trimming and dropping empties", () => {
    expect(splitHandles("@a, b\n\n c ,")).toEqual(["a", "b", "c"]);
  });

  it("dedupes case-insensitively, keeping the first spelling", () => {
    expect(splitHandles(["@Name", "name", "NAME"])).toEqual(["Name"]);
  });
});

describe("handle validation", () => {
  it("accepts 2–64 letters, numbers, dots, dashes and underscores", () => {
    expect(isValidHandle("ab")).toBe(true);
    expect(isValidHandle("@launch_notes")).toBe(true);
    expect(isValidHandle("a")).toBe(false);
    expect(isValidHandle("has space")).toBe(false);
    expect(isValidHandle("bad!chars")).toBe(false);
  });

  it("only treats a single token as a handle", () => {
    expect(looksLikeHandle("@launchnotes")).toBe(true);
    expect(looksLikeHandle("launch notes")).toBe(false);
    expect(looksLikeHandle("")).toBe(false);
  });
});

describe("formatHandles", () => {
  it("joins bare handles for the form field", () => {
    expect(formatHandles(["a", "b"])).toBe("a, b");
    expect(formatHandles([])).toBe("");
  });
});
