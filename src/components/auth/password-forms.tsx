"use client";

import { useActionState } from "react";
import { forgotPasswordAction, resetPasswordAction } from "@/server/actions/auth";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input } from "@/components/ui/input";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, idleState);
  return (
    <form action={action} className="space-y-4">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <Field label="Email" htmlFor="email" required>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      </Field>
      <SubmitButton className="w-full" pendingLabel="Sending link">
        Send reset link
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, idleState);
  return (
    <form action={action} className="space-y-4">
      {state.message && <Alert>{state.message}</Alert>}
      <input type="hidden" name="token" value={token} />
      <Field label="New password" hint="10+ characters" htmlFor="password" required>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label="Confirm password" htmlFor="confirmPassword" required>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton className="w-full" pendingLabel="Updating">
        Set new password
      </SubmitButton>
    </form>
  );
}
