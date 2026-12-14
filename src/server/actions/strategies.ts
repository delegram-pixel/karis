"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { fieldFor, messageFor } from "@/lib/errors";
import { generateSchema, strategySchema } from "@/lib/validation/schemas";
import {
  createStrategy,
  deleteStrategy,
  duplicateStrategy,
  setStrategyActive,
  updateStrategy,
} from "@/services/strategies";
import { generatePostForStrategy } from "@/services/generation";
import type { FormState } from "@/server/form-state";

function readStrategy(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    instructions: String(formData.get("instructions") ?? ""),
    tone: String(formData.get("tone") ?? "CASUAL"),
    categories: String(formData.get("categories") ?? ""),
    hashtags: String(formData.get("hashtags") ?? ""),
    mentions: String(formData.get("mentions") ?? ""),
    channelId: String(formData.get("channelId") ?? ""),
    generationFrequency: String(formData.get("generationFrequency") ?? "MANUAL"),
    postsPerRun: String(formData.get("postsPerRun") ?? "1"),
    isActive: formData.get("isActive") === "on",
  };
}

export async function createStrategyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const raw = readStrategy(formData);
  const parsed = strategySchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue?.message ?? "Check the form.",
      field: issue?.path.join("."),
      values: raw as unknown as Record<string, string>,
    };
  }

  let id: string;
  try {
    const created = await createStrategy(user.id, parsed.data);
    id = created.id;
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }

  revalidatePath("/strategies");
  redirect(`/strategies/${id}?created=1`);
}

export async function updateStrategyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = String(formData.get("strategyId") ?? "");
  const raw = readStrategy(formData);
  const parsed = strategySchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue?.message ?? "Check the form.", field: issue?.path.join(".") };
  }

  try {
    await updateStrategy(user.id, id, parsed.data);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }

  revalidatePath("/strategies");
  revalidatePath(`/strategies/${id}`);
  return { ok: true, message: "Strategy saved." };
}

export async function duplicateStrategyAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("strategyId") ?? "");
  const copy = await duplicateStrategy(user.id, id);
  revalidatePath("/strategies");
  redirect(`/strategies/${copy.id}`);
}

export async function toggleStrategyAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("strategyId") ?? "");
  const active = formData.get("active") === "true";
  await setStrategyActive(user.id, id, active);
  revalidatePath("/strategies");
  revalidatePath(`/strategies/${id}`);
}

export async function deleteStrategyAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("strategyId") ?? "");
  await deleteStrategy(user.id, id);
  revalidatePath("/strategies");
  redirect("/strategies");
}

export async function generateNowAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = generateSchema.safeParse({
    strategyId: String(formData.get("strategyId") ?? ""),
    extraInstructions: String(formData.get("extraInstructions") ?? ""),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue?.message ?? "Choose a strategy.", field: issue?.path.join(".") };
  }

  let postId: string;
  try {
    const result = await generatePostForStrategy({
      userId: user.id,
      strategyId: parsed.data.strategyId,
      extraInstructions: parsed.data.extraInstructions,
      trigger: "MANUAL",
    });
    postId = result.postId;
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }

  revalidatePath("/review");
  redirect(`/review/${postId}`);
}
