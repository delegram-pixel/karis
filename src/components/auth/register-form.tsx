"use client";

import { useActionState } from "react";
import { registerAction } from "@/server/actions/auth";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input } from "@/components/ui/input";

export function RegisterForm({ token }: { token: string }) {
  const [state, action] = useActionState(registerAction, idleState);

  return (
    <form action={action} className="space-y-4">
      {state.message && <Alert>{state.message}</Alert>}
      <input type="hidden" name="token" value={token} />
      <Field label="Username" hint="visible to nobody but you" htmlFor="username" required>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          required
          minLength={3}
          maxLength={24}
          defaultValue={state.values?.username}
          placeholder="launch_notes"
        />
      </Field>
      <Field label="Password" hint="10+ characters" htmlFor="password" required>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label="Confirm password" htmlFor="confirmPassword" required>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton className="w-full" pendingLabel="Creating account">
        Create account
      </SubmitButton>
      <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">
        By creating an account you accept the terms of service and privacy policy.
      </p>
    </form>
  );
}
