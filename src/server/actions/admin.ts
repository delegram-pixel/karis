"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, requireAdmin } from "@/lib/auth/require-user";
import { disconnectChannel } from "@/services/channels";
import { createInvitation, revokeInvitation } from "@/services/invitations";
import { changePassword, deleteAccount, updateProfile } from "@/services/users";
import { notify, markAllNotificationsRead } from "@/services/notifications";
import { changePasswordSchema, inviteSchema, settingsSchema } from "@/lib/validation/schemas";
import { fieldFor, messageFor } from "@/lib/errors";
import { db } from "@/lib/db";
import { audit } from "@/services/audit";
import type { FormState } from "@/server/form-state";

export async function disconnectChannelAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("channelId") ?? "");
  await disconnectChannel(user.id, id);
  revalidatePath("/channels");
  revalidatePath("/schedule");
}

export async function createInviteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = inviteSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the email.", field: "email" };
  }
  try {
    await createInvitation({ invitedById: admin.id, ...parsed.data });
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  revalidatePath("/admin/invitations");
  return { ok: true, message: `Invitation sent to ${parsed.data.email}.` };
}

export async function revokeInviteAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("invitationId") ?? "");
  await revokeInvitation(id, admin.id);
  revalidatePath("/admin/invitations");
}

export async function suspendUserAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("userId") ?? "");
  if (id === admin.id) return;
  await db.user.update({ where: { id }, data: { status: "SUSPENDED", sessionVersion: { increment: 1 } } });
  await audit({ userId: admin.id, entity: "user", entityId: id, action: "user.suspend" });
  await notify({
    userId: id,
    kind: "SYSTEM",
    title: "Your account was suspended",
    body: "Contact the workspace owner if you think this is a mistake.",
  });
  revalidatePath("/admin/users");
}

export async function reactivateUserAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("userId") ?? "");
  await db.user.update({ where: { id }, data: { status: "ACTIVE" } });
  await audit({ userId: admin.id, entity: "user", entityId: id, action: "user.reactivate" });
  revalidatePath("/admin/users");
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse({
    username: String(formData.get("username") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
    emailOnPostReady: formData.get("emailOnPostReady") === "on",
    emailOnPublish: formData.get("emailOnPublish") === "on",
    emailOnFailure: formData.get("emailOnFailure") === "on",
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form.", field: parsed.error.issues[0]?.path.join(".") };
  }
  try {
    await updateProfile(user.id, parsed.data);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  revalidatePath("/settings");
  return { ok: true, message: "Settings saved." };
}

export async function deleteAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  if (confirmation !== "DELETE") {
    return { ok: false, message: 'Type DELETE to confirm.', field: "confirmation" };
  }
  try {
    await deleteAccount(user.id, password);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  redirect("/login?account=deleted");
}

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await markAllNotificationsRead(user.id);
  revalidatePath("/overview");
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check the password fields.",
      field: parsed.error.issues[0]?.path.join("."),
    };
  }
  try {
    await changePassword(user.id, parsed.data.currentPassword, parsed.data.password);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  revalidatePath("/settings");
  return { ok: true, message: "Password changed." };
}

export async function updateProfileSimpleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await updateProfile(user.id, {
    username: String(formData.get("username") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
    emailOnPostReady: formData.get("emailOnPostReady") === "on",
    emailOnPublish: formData.get("emailOnPublish") === "on",
    emailOnFailure: formData.get("emailOnFailure") === "on",
  });
  revalidatePath("/settings");
}

export async function deleteAccountSimpleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");
  if (confirmation !== "DELETE") return;
  await deleteAccount(user.id, password);
}

export async function changePasswordSimpleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) return;
  await changePassword(user.id, parsed.data.currentPassword, parsed.data.password);
  revalidatePath("/settings");
}

export async function createInviteSimpleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = inviteSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) return;
  await createInvitation({ invitedById: admin.id, ...parsed.data });
  revalidatePath("/admin/invitations");
}
