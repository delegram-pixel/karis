import { describe, expect, it } from "vitest";
import { GenerationError } from "@/lib/gemini/client";
import { messageFor } from "@/lib/errors";

describe("generation errors", () => {
  it("surfaces model availability errors instead of hiding them behind the generic fallback", () => {
    const error = new GenerationError(
      "MODEL_UNAVAILABLE",
      "The configured Gemini model is not available for this API key.",
    );

    expect(messageFor(error)).toBe("The configured Gemini model is not available for this API key.");
  });
});
