import "server-only";
import { GoogleGenAI } from "@google/genai";
import { env } from "@/lib/config";
import { AppError } from "@/lib/errors";

let client: GoogleGenAI | null = null;

function getClient() {
  if (!env.GEMINI_API_KEY) return null;
  client ??= new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY,
    httpOptions: { timeout: env.GEMINI_TIMEOUT_MS },
  });
  return client;
}

export type GenerationResult = {
  text: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
};

export class GenerationError extends AppError {
  constructor(
    code: "NOT_CONFIGURED" | "MODEL_UNAVAILABLE" | "RATE_LIMITED" | "SAFETY" | "EMPTY" | "UPSTREAM",
    message: string,
  ) {
    super(code, message);
    this.name = "GenerationError";
  }
}

export async function generateText(system: string, user: string, temperature = 0.9): Promise<GenerationResult> {
  const ai = getClient();
  if (!ai) throw new GenerationError("NOT_CONFIGURED", "GEMINI_API_KEY is not configured.");

  const started = Date.now();
  let response;
  try {
    response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: user,
      config: {
        systemInstruction: system,
        temperature,
        maxOutputTokens: 1024,
        responseMimeType: "text/plain",
      },
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    console.error("[gemini] generation request failed", {
      model: env.GEMINI_MODEL,
      detail: raw.slice(0, 240),
    });
    if (/404|NOT_FOUND|no longer available|model.{0,40}(?:not found|unavailable)/i.test(raw)) {
      throw new GenerationError(
        "MODEL_UNAVAILABLE",
        `The configured Gemini model (${env.GEMINI_MODEL}) is not available for this API key. Set GEMINI_MODEL to a model available in Google AI Studio.`,
      );
    }
    if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
      throw new GenerationError("RATE_LIMITED", "Gemini is rate-limiting requests. Try again later.");
    }
    if (/401|403|API key/i.test(raw)) {
      throw new GenerationError("NOT_CONFIGURED", "Gemini rejected our credentials.");
    }
    throw new GenerationError("UPSTREAM", "Gemini could not complete generation. Check the API key and configured model, then try again.");
  }

  const text = (response.text ?? "").trim();
  if (!text) {
    const blocked = response.candidates?.[0]?.finishReason;
    if (blocked === "SAFETY" || blocked === "PROHIBITED_CONTENT") {
      throw new GenerationError("SAFETY", "Gemini refused this prompt. Adjust the strategy instructions.");
    }
    throw new GenerationError("EMPTY", "Gemini returned an empty response.");
  }

  const usage = response.usageMetadata;
  return {
    text,
    model: env.GEMINI_MODEL,
    inputTokens: usage?.promptTokenCount ?? null,
    outputTokens: usage?.candidatesTokenCount ?? null,
    latencyMs: Date.now() - started,
  };
}
