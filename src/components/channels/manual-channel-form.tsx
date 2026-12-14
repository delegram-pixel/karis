"use client";

import { useActionState } from "react";
import { addManualChannelAction } from "@/server/actions/channels";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input } from "@/components/ui/input";

export function ManualChannelForm() {
  const [state, action] = useActionState(addManualChannelAction, idleState);

  return (
    <form action={action} className="space-y-4">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Channel name" htmlFor="channelName" required>
          <Input
            id="channelName"
            name="channelName"
            required
            maxLength={120}
            defaultValue={state.values?.channelName}
            placeholder="Launch Notes"
          />
        </Field>
        <Field label="Handle" hint="@name or channel URL" htmlFor="handle" required>
          <Input
            id="handle"
            name="handle"
            required
            maxLength={140}
            defaultValue={state.values?.handle}
            placeholder="@launchnotes"
          />
        </Field>
        <SubmitButton variant="secondary" pendingLabel="Adding">
          Add channel
        </SubmitButton>
      </div>

      <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">
        added without oauth · no tokens stored · posts can only be published manually
      </p>
    </form>
  );
}
