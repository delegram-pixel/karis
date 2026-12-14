"use client";

import { useActionState } from "react";
import { resendVerificationAction, verifyEmailAction } from "@/server/actions/auth";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";

export function VerifyEmailForm({ token }: { token: string }) {
  const [state, action] = useActionState(verifyEmailAction, idleState);
  return (
    <form action={action} className="space-y-4">
      {state.message && <Alert>{state.message}</Alert>}
      <input type="hidden" name="token" value={token} />
      <SubmitButton className="w-full" pendingLabel="Confirming">
        Confirm this email
      </SubmitButton>
    </form>
  );
}

export function ResendForm() {
  const [state, action] = useActionState(
    async () => resendVerificationAction(),
    idleState,
  );
  return (
    <form action={action} className="space-y-3">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <SubmitButton variant="secondary" className="w-full" pendingLabel="Sending">
        Resend verification email
      </SubmitButton>
    </form>
  );
}
