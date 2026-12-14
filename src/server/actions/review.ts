"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { fieldFor, messageFor } from "@/lib/errors";
import { postEditSchema, scheduleSchema } from "@/lib/validation/schemas";
import {
  approvePost,
  confirmManualPublish,
  deletePost,
  rejectPost,
  savePostContent,
  schedulePost,
  unschedulePost,
} from "@/services/review";
import { publishNow } from "@/services/publishing";
import type { FormState } from "@/server/form-state";

function postId(formData: FormData) {
  return String(formData.get("postId") ?? "");
}

export async function saveContentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = postEditSchema.safeParse({
    postId: postId(formData),
    content: String(formData.get("content") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the content.", field: "content" };
  }
  try {
    await savePostContent(user.id, parsed.data.postId, parsed.data.content);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  revalidatePath(`/review/${parsed.data.postId}`);
  revalidatePath("/review");
  return { ok: true, message: "Saved. Approval required again." };
}

export async function approveAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = postId(formData);
  try {
    await approvePost(user.id, id);
  } catch {
    redirect(`/review/${id}?error=approve`);
  }
  revalidatePath(`/review/${id}`);
  revalidatePath("/review");
  revalidatePath("/overview");
  redirect(`/review/${id}?approved=1`);
}

export async function rejectAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = postId(formData);
  const note = String(formData.get("note") ?? "");
  await rejectPost(user.id, id, note);
  revalidatePath("/review");
  redirect("/review?rejected=1");
}

export async function scheduleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = scheduleSchema.safeParse({
    postId: postId(formData),
    scheduledAt: String(formData.get("scheduledAt") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Pick a time.", field: "scheduledAt" };
  }

  const when = new Date(parsed.data.scheduledAt);
  try {
    await schedulePost(user.id, parsed.data.postId, when);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  revalidatePath(`/review/${parsed.data.postId}`);
  revalidatePath("/schedule");
  return { ok: true, message: `Scheduled for ${when.toISOString().slice(0, 16).replace("T", " ")} UTC.` };
}

export async function unscheduleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = postId(formData);
  await unschedulePost(user.id, id);
  revalidatePath(`/review/${id}`);
  revalidatePath("/schedule");
}

export async function deletePostAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = postId(formData);
  await deletePost(user.id, id);
  revalidatePath("/review");
  redirect("/review?deleted=1");
}

export async function publishNowAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = postId(formData);
  try {
    await publishNow(user.id, id);
  } catch (error) {
    redirect(`/review/${id}?error=${encodeURIComponent(messageFor(error))}`);
  }
  revalidatePath(`/review/${id}`);
  redirect(`/review/${id}?publish=attempted`);
}

export async function confirmManualPublishAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = postId(formData);
  try {
    await confirmManualPublish(user.id, id);
  } catch (error) {
    redirect(`/review/${id}?error=${encodeURIComponent(messageFor(error))}`);
  }
  revalidatePath(`/review/${id}`);
  revalidatePath("/overview");
  redirect(`/review/${id}?published=manual`);
}
