"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/server/actions/auth";
import { deleteAccountAction, updateProfileAction } from "@/server/actions/admin";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input, Select } from "@/components/ui/input";
import { TIMEZONES } from "@/lib/format";

export function ProfileForm({
  username,
  timezone,
  emailOnPostReady,
  emailOnPublish,
  emailOnFailure,
}: {
  username: string;
  timezone: string;
  emailOnPostReady: boolean;
  emailOnPublish: boolean;
  emailOnFailure: boolean;
}) {
  const [state, action] = useActionState(updateProfileAction, idleState);

  return (
    <form action={action} className="space-y-5">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Username" hint="3–24 chars" htmlFor="username" required>
          <Input id="username" name="username" defaultValue={username} required minLength={3} maxLength={24} />
        </Field>
        <Field label="Time zone" htmlFor="timezone">
          <Select id="timezone" name="timezone" defaultValue={timezone}>
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <fieldset className="space-y-2 border-t border-line pt-4">
        <legend className="eyebrow mb-2">Email notifications</legend>
        {[
          ["emailOnPostReady", "A post is ready for review", emailOnPostReady],
          ["emailOnPublish", "A post was published", emailOnPublish],
          ["emailOnFailure", "Publishing failed or access expired", emailOnFailure],
        ].map(([name, label, checked]) => (
          <label key={String(name)} className="flex items-center gap-2.5 text-body-sm text-ash-400">
            <input
              type="checkbox"
              name={String(name)}
              defaultChecked={Boolean(checked)}
              className="size-3.5 accent-lime-400"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <SubmitButton pendingLabel="Saving">Save settings</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(changePasswordAction, idleState);
  return (
    <form action={action} className="max-w-[420px] space-y-5">
      {state.message && <Alert>{state.message}</Alert>}
      <Field label="Current password" htmlFor="currentPassword" required>
        <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" hint="10+ characters" htmlFor="password" required>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" required>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton variant="secondary" pendingLabel="Updating">
        Change password
      </SubmitButton>
      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
        changing your password signs out every session
      </p>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccountAction, idleState);
  return (
    <form action={action} className="max-w-[420px] space-y-4">
      {state.message && <Alert>{state.message}</Alert>}
      <p className="text-body-sm text-ash-400">
        Deleting removes your channels, strategies, posts and history. This cannot be undone.
      </p>
      <Field label="Password" htmlFor="password" required>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="Type DELETE to confirm" htmlFor="confirmation" required>
        <Input id="confirmation" name="confirmation" placeholder="DELETE" required />
      </Field>
      <SubmitButton variant="danger" pendingLabel="Deleting">
        Delete my account
      </SubmitButton>
    </form>
  );
}
