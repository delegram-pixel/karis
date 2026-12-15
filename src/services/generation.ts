import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { hashContent } from "@/lib/crypto";
import { generateText } from "@/lib/gemini/client";
import { isTooSimilar, sanitizePost, similarity } from "@/lib/generation/sanitize";
import type { GenerationFrequency, GenerationTrigger, Tone } from "@/generated/prisma/enums";
import { notify } from "@/services/notifications";

const TONE: Record<Tone, string> = {
  PROFESSIONAL: "composed, precise, no slang",
  CASUAL: "conversational, first person, short lines",
  PLAYFUL: "light, witty, never cringey",
  INSPIRATIONAL: "warm and motivating without clichés",
  TECHNICAL: "specific and concrete, comfortable with jargon",
  PROVOCATIVE: "opinionated and direct, but never hostile",
  EDUCATING: "explanatory, patient, one idea at a time",
};

export function nextRunAfter(frequency: GenerationFrequency, from = new Date()) {
  const hours: Record<GenerationFrequency, number | null> = {
    MANUAL: null,
    EVERY_6H: 6,
    DAILY: 24,
    WEEKLY: 24 * 7,
  };
  const h = hours[frequency];
  return h === null ? null : new Date(from.getTime() + h * 60 * 60 * 1000);
}

function buildPrompt(input: {
  strategy: {
    name: string;
    description: string | null;
    instructions: string;
    tone: Tone;
    categories: string[];
    hashtags: string[];
    mentions: string[];
  };
  channel: { channelName: string; channelHandle: string | null };
  recent: string[];
  extra: string;
}) {
  const { strategy, channel, recent, extra } = input;

  const system = [
    `You write YouTube Community posts for the channel "${channel.channelName}"${
      channel.channelHandle ? ` (${channel.channelHandle})` : ""
    }.`,
    "",
    "The channel owner's saved strategy is authoritative. Follow it exactly:",
    `--- STRATEGY: ${strategy.name} ---`,
    strategy.description ? `Summary: ${strategy.description}` : "",
    strategy.instructions,
    `Tone: ${TONE[strategy.tone]}.`,
    strategy.categories.length ? `Topics to draw from: ${strategy.categories.join(", ")}.` : "",
    "",
    "Hard rules:",
    "- Plain text only. No markdown, no headings, no bullet lists, no code blocks, no emoji spam.",
    "- 2 to 5 sentences, or two short paragraphs. Under 900 characters.",
    "- Never invent links, giveaways, dates or numbers you were not given.",
    "- Do not write @handles or channel tags. Tagging happens outside the post.",
    strategy.mentions.length
      ? `- These channels may be tagged by the publisher: ${strategy.mentions.map((m) => `@${m}`).join(", ")}. Do not write their handles in the text.`
      : "- Do not tag or mention anyone.",
    strategy.hashtags.length
      ? `- Do not write hashtags. They are appended automatically: ${strategy.hashtags.map((h) => `#${h}`).join(" ")}`
      : "- Do not use hashtags.",
    "",
    "Do not repeat the theme, opening line or phrasing of these recent posts:",
    recent.length ? recent.map((p, i) => `(${i + 1}) ${p.slice(0, 280)}`).join("\n") : "(none yet)",
    "",
    "Return only the post text.",
  ]
    .filter(Boolean)
    .join("\n");

  const user = [
    `Write one new community post for ${channel.channelName}.`,
    extra.trim() ? `\nAdditional instruction for this post only (it must not contradict the strategy):\n${extra.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return { system, user };
}

export type GenerateInput = {
  userId: string;
  strategyId: string;
  extraInstructions?: string;
  trigger: GenerationTrigger;
};

export async function generatePostForStrategy(input: GenerateInput) {
  if (!env.GEMINI_API_KEY) {
    throw new AppError("GEN_NOT_CONFIGURED", "Content generation is not configured (no Gemini API key).");
  }

  const strategy = await db.contentStrategy.findFirst({
    where: { id: input.strategyId, userId: input.userId, deletedAt: null },
    include: {
      channel: { select: { id: true, channelName: true, channelHandle: true, status: true } },
    },
  });
  if (!strategy) throw new AppError("STRATEGY_NOT_FOUND", "Strategy not found.");
  if (input.trigger === "SCHEDULED" && !strategy.isActive) {
    throw new AppError("STRATEGY_PAUSED", "Strategy is paused.");
  }
  if (strategy.channel.status !== "CONNECTED" && strategy.channel.status !== "MANUAL") {
    throw new AppError("CHANNEL_DISCONNECTED", "The strategy's channel is not connected.");
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [user, recentPosts, runsToday] = await Promise.all([
    db.user.findUnique({
      where: { id: input.userId },
      select: { dailyGenerationLimit: true, username: true },
    }),
    db.post.findMany({
      where: { userId: input.userId, strategyId: strategy.id, status: { not: "REJECTED" } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { content: true },
    }),
    db.generationRun.count({ where: { userId: input.userId, createdAt: { gte: since } } }),
  ]);

  if (!user) throw new AppError("USER_NOT_FOUND", "Account not found.");
  if (runsToday >= user.dailyGenerationLimit) {
    throw new AppError(
      "GEN_LIMIT",
      `Daily generation limit reached (${user.dailyGenerationLimit}). It resets on a rolling 24-hour window.`,
    );
  }

  const recent = recentPosts.map((p) => p.content);
  const { system, user: prompt } = buildPrompt({
    strategy,
    channel: strategy.channel,
    recent,
    extra: input.extraInstructions ?? "",
  });

  let attempt = 0;
  let lastReason = "";
  let accepted: { content: string } | null = null;
  let meta: { model: string; inputTokens: number | null; outputTokens: number | null; latencyMs: number } | null =
    null;

  while (attempt < 2 && !accepted) {
    attempt++;
    const composed = attempt === 1 ? { system, user: prompt } : { system: system + "\n\nAvoid the previous draft entirely — new angle, new opening.", user: prompt };
    const result = await generateText(composed.system, composed.user, attempt === 1 ? 0.9 : 1);
    meta = {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      latencyMs: result.latencyMs,
    };

    const sanitized = sanitizePost(result.text, {
      hashtags: strategy.hashtags,
      maxChars: env.MAX_POST_CHARS,
    });
    if (!sanitized.ok) {
      lastReason = sanitized.reason;
      continue;
    }
    if (isTooSimilar(sanitized.content, recent)) {
      lastReason = `Too similar to an existing post (overlap ${(similarity(sanitized.content, recent[0] ?? "") * 100).toFixed(0)}%).`;
      continue;
    }
    accepted = { content: sanitized.content };
  }

  if (!accepted || !meta) {
    await db.generationRun.create({
      data: {
        userId: input.userId,
        strategyId: strategy.id,
        trigger: input.trigger,
        status: "FAILED",
        errorCode: "VALIDATION",
        errorMessage: lastReason || "Generation did not produce a usable post.",
      },
    });
    throw new AppError("GEN_INVALID", lastReason || "Generation did not produce a usable post.");
  }

  const [post] = await db.$transaction([
    db.post.create({
      data: {
        userId: input.userId,
        channelId: strategy.channelId,
        channelLabel: strategy.channel.channelHandle ?? strategy.channel.channelName,
        strategyId: strategy.id,
        content: accepted.content,
        contentHash: hashContent(accepted.content),
        mentions: strategy.mentions,
        status: "PENDING_REVIEW",
      },
      select: { id: true },
    }),
    db.generationRun.create({
      data: {
        userId: input.userId,
        strategyId: strategy.id,
        trigger: input.trigger,
        status: "SUCCEEDED",
        model: meta.model,
        inputTokens: meta.inputTokens,
        outputTokens: meta.outputTokens,
        latencyMs: meta.latencyMs,
      },
    }),
    db.contentStrategy.update({
      where: { id: strategy.id },
      data: {
        lastGeneratedAt: new Date(),
        ...(input.trigger === "SCHEDULED"
          ? { nextRunAt: nextRunAfter(strategy.generationFrequency) }
          : {}),
      },
    }),
  ]);

  await db.generationRun.updateMany({
    where: { userId: input.userId, strategyId: strategy.id, postId: null, status: "SUCCEEDED" },
    data: { postId: post.id },
  });

  await notify({
    userId: input.userId,
    kind: "POST_READY",
    title: "New post ready for review",
    body: `${strategy.name} generated a post for ${strategy.channel.channelHandle ?? strategy.channel.channelName}.`,
    href: `/review/${post.id}`,
    email: true,
  });

  return { postId: post.id };
}
