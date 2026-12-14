"use client";

import { useActionState } from "react";
import { createInviteAction } from "@/server/actions/admin";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input } from "@/components/ui/input";

export function InviteForm() {
  const [state, action] = useActionState(createInviteAction, idleState);
  return (
    <form action={action} className="space-y-4">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Email" htmlFor="email" required>
          <Input id="email" name="email" type="email" required placeholder="creator@example.com" />
        </Field>
        <Field label="Note" hint="optional" htmlFor="note">
          <Input id="note" name="note" maxLength={140} placeholder="YT launch channel" />
        </Field>
        <SubmitButton pendingLabel="Inviting">Send invitation</SubmitButton>
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
        the invite email contains a single-use link that expires in 7 days
      </p>
    </form>
  );
}
