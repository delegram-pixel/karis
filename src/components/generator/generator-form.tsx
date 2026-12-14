"use client";

import { useActionState } from "react";
import { generateNowAction } from "@/server/actions/strategies";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Select, Textarea } from "@/components/ui/input";

export function GeneratorForm({
  strategies,
  selected,
  disabled,
  disabledReason,
}: {
  strategies: { id: string; name: string; channelLabel: string; isActive: boolean }[];
  selected?: string;
  disabled: boolean;
  disabledReason?: string;
}) {
  const [state, action] = useActionState(generateNowAction, idleState);

  return (
    <form action={action} className="space-y-5">
      {disabled && <Alert tone="info">{disabledReason}</Alert>}
      {state.message && <Alert>{state.message}</Alert>}

      <Field label="Strategy" htmlFor="strategyId" required>
        <Select id="strategyId" name="strategyId" defaultValue={selected ?? strategies[0]?.id} required>
          {strategies.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} — {s.channelLabel}
              {s.isActive ? "" : " (paused)"}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Additional instructions for this post"
        hint="optional — additive, never overrides the strategy"
        htmlFor="extraInstructions"
      >
        <Textarea
          id="extraInstructions"
          name="extraInstructions"
          rows={4}
          maxLength={1000}
          placeholder="Lean into the release we shipped yesterday. Mention the outage postmortem only if it fits."
        />
      </Field>

      <SubmitButton className="w-full" pendingLabel="Generating" disabled={disabled}>
        Generate draft
      </SubmitButton>

      <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">
        The draft lands in the review queue. Hashtags and mentions are re-validated server-side; invented
        handles are stripped before you ever see the post.
      </p>
    </form>
  );
}
