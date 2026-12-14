"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth/auth";
import { requireUser, getSessionUser } from "@/lib/auth/require-user";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/schemas";
import { fieldFor, messageFor } from "@/lib/errors";
import { takeToken } from "@/lib/rate-limit";
import {
  changePassword,
  registerUser,
  requestPasswordReset,
  resetPassword,
  resendVerification,
  verifyEmail,
} from "@/services/users";
import type { FormState } from "@/server/form-state";

async function clientKey(scope: string, extra = "") {
  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown";
  return `${scope}:${ip}:${extra}`;
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    token: String(formData.get("token") ?? ""),
    username: String(formData.get("username") ?? ""),
  };

  const limited = await takeToken(await clientKey("register"), 5, 60 * 60 * 1000);
  if (!limited.ok) {
    return { ok: false, message: "Too many attempts from this address. Try again later.", values };
  }

  const parsed = registerSchema.safeParse({
    token: values.token,
    username: values.username,
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue?.message ?? "Check the form.",
      field: issue?.path.join("."),
      values,
    };
  }

  try {
    await registerUser(parsed.data);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error), values };
  }

  redirect("/verify-email?sent=1");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const values = { email };

  const limited = await takeToken(await clientKey("login", email), 10, 15 * 60 * 1000);
  if (!limited.ok) {
    return {
      ok: false,
      message: "Too many sign-in attempts. Wait a few minutes and try again.",
      values,
    };
  }

  const parsed = loginSchema.safeParse({ email, password: String(formData.get("password") ?? "") });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form.", field: "email", values };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { ok: false, message: "Email or password is incorrect.", values };
    }
    throw error;
  }

  redirect("/overview");
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function verifyEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  try {
    await verifyEmail(token);
  } catch (error) {
    return { ok: false, message: messageFor(error) };
  }
  redirect("/login?verified=1");
}

export async function resendVerificationAction(): Promise<FormState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in first." };
  try {
    await resendVerification(user.id);
    return { ok: true, message: "Verification email sent." };
  } catch (error) {
    return { ok: false, message: messageFor(error) };
  }
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse({ email: String(formData.get("email") ?? "") });
  if (!parsed.success) {
    return { ok: false, message: "Enter a valid email address.", field: "email" };
  }
  await requestPasswordReset(parsed.data.email);
  return {
    ok: true,
    message: "If that address has an account, a reset link is on its way.",
  };
}

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    token: String(formData.get("token") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue?.message ?? "Check the form.", field: issue?.path.join(".") };
  }
  try {
    await resetPassword(parsed.data.token, parsed.data.password);
  } catch (error) {
    return { ok: false, message: messageFor(error) };
  }
  redirect("/login?reset=1");
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: String(formData.get("currentPassword") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: issue?.message ?? "Check the form.", field: issue?.path.join(".") };
  }
  try {
    await changePassword(user.id, parsed.data.currentPassword, parsed.data.password);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error) };
  }
  // sessionVersion changed — the current JWT is now invalid by design.
  await signOut({ redirectTo: "/login?password=changed" });
  return { ok: true };
}
