import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { strategySchema } from "@/lib/validation/schemas";
import type { z } from "zod";
import { nextRunAfter } from "@/services/generation";
import { isUsableChannel } from "@/services/channels";
import { audit } from "@/services/audit";

type StrategyInput = z.infer<typeof strategySchema>;

export function listStrategies(userId: string) {
  return db.contentStrategy.findMany({
    where: { userId, deletedAt: null },
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    include: {
      channel: { select: { id: true, channelName: true, channelHandle: true, status: true } },
      _count: { select: { posts: true } },
    },
  });
}

export async function getStrategy(userId: string, id: string) {
  const strategy = await db.contentStrategy.findFirst({
    where: { id, userId, deletedAt: null },
    include: {
      channel: { select: { id: true, channelName: true, channelHandle: true, status: true } },
      _count: { select: { posts: true, generationRuns: true } },
    },
  });
  if (!strategy) throw new AppError("STRATEGY_NOT_FOUND", "Strategy not found.");
  return strategy;
}

async function assertChannel(userId: string, channelId: string) {
  const channel = await db.channel.findFirst({
    where: { id: channelId, userId },
    select: { id: true, status: true },
  });
  if (!channel) throw new AppError("CHANNEL_NOT_FOUND", "Channel not found.", "channelId");
  if (!isUsableChannel(channel.status)) {
    throw new AppError(
      "CHANNEL_UNAVAILABLE",
      channel.status === "NEEDS_RECONNECT"
        ? "Reconnect that channel with Google before using it."
        : "That channel is disconnected. Add or reconnect it first.",
      "channelId",
    );
  }
  return channel;
}

function nextRunValue(frequency: StrategyInput["generationFrequency"], isActive: boolean) {
  if (!isActive || frequency === "MANUAL") return null;
  return nextRunAfter(frequency);
}

export async function createStrategy(userId: string, input: StrategyInput) {
  await assertChannel(userId, input.channelId);

  const strategy = await db.contentStrategy.create({
    data: {
      userId,
      channelId: input.channelId,
      name: input.name,
      description: input.description || null,
      instructions: input.instructions,
      tone: input.tone,
      categories: input.categories,
      hashtags: input.hashtags,
      mentions: input.mentions,
      generationFrequency: input.generationFrequency,
      postsPerRun: input.postsPerRun,
      isActive: input.isActive,
      nextRunAt: nextRunValue(input.generationFrequency, input.isActive),
    },
    select: { id: true },
  });

  await audit({ userId, entity: "strategy", entityId: strategy.id, action: "strategy.create" });
  return strategy;
}

export async function updateStrategy(userId: string, id: string, input: StrategyInput) {
  await assertChannel(userId, input.channelId);
  const existing = await db.contentStrategy.findFirst({
    where: { id, userId, deletedAt: null },
    select: { id: true, generationFrequency: true, isActive: true, nextRunAt: true },
  });
  if (!existing) throw new AppError("STRATEGY_NOT_FOUND", "Strategy not found.");

  const scheduleChanged =
    existing.generationFrequency !== input.generationFrequency || existing.isActive !== input.isActive;

  await db.contentStrategy.update({
    where: { id },
    data: {
      channelId: input.channelId,
      name: input.name,
      description: input.description || null,
      instructions: input.instructions,
      tone: input.tone,
      categories: input.categories,
      hashtags: input.hashtags,
      mentions: input.mentions,
      generationFrequency: input.generationFrequency,
      postsPerRun: input.postsPerRun,
      isActive: input.isActive,
      ...(scheduleChanged
        ? { nextRunAt: input.isActive ? existing.nextRunAt ?? nextRunValue(input.generationFrequency, true) : null }
        : {}),
    },
  });

  await audit({ userId, entity: "strategy", entityId: id, action: "strategy.update" });
}

export async function duplicateStrategy(userId: string, id: string) {
  const source = await db.contentStrategy.findFirst({
    where: { id, userId, deletedAt: null },
  });
  if (!source) throw new AppError("STRATEGY_NOT_FOUND", "Strategy not found.");

  const copy = await db.contentStrategy.create({
    data: {
      userId,
      channelId: source.channelId,
      name: `${source.name} copy`.slice(0, 60),
      description: source.description,
      instructions: source.instructions,
      tone: source.tone,
      categories: source.categories,
      hashtags: source.hashtags,
      mentions: source.mentions,
      generationFrequency: source.generationFrequency,
      postsPerRun: source.postsPerRun,
      isActive: false,
      nextRunAt: null,
    },
    select: { id: true },
  });

  await audit({ userId, entity: "strategy", entityId: copy.id, action: "strategy.duplicate" });
  return copy;
}

export async function setStrategyActive(userId: string, id: string, isActive: boolean) {
  const strategy = await db.contentStrategy.findFirst({
    where: { id, userId, deletedAt: null },
    select: { generationFrequency: true },
  });
  if (!strategy) throw new AppError("STRATEGY_NOT_FOUND", "Strategy not found.");

  await db.contentStrategy.update({
    where: { id },
    data: {
      isActive,
      nextRunAt: isActive ? nextRunValue(strategy.generationFrequency, true) : null,
    },
  });
  await audit({
    userId,
    entity: "strategy",
    entityId: id,
    action: isActive ? "strategy.activate" : "strategy.pause",
  });
}

export async function deleteStrategy(userId: string, id: string) {
  const deleted = await db.contentStrategy.updateMany({
    where: { id, userId, deletedAt: null },
    data: { deletedAt: new Date(), isActive: false, nextRunAt: null },
  });
  if (deleted.count !== 1) throw new AppError("STRATEGY_NOT_FOUND", "Strategy not found.");
  await audit({ userId, entity: "strategy", entityId: id, action: "strategy.delete" });
}
