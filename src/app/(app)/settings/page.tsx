import { requireUser } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/ui/page";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  changePasswordSimpleAction,
  deleteAccountSimpleAction,
  updateProfileSimpleAction,
} from "@/server/actions/admin";

export default async function SettingsPage() {
  const user = await requireUser();
  const account = await db.user.findUnique({
    where: { id: user.id },
    select: {
      username: true,
      email: true,
      timezone: true,
      emailOnPostReady: true,
      emailOnPublish: true,
      emailOnFailure: true,
    },
  });
  if (!account) return null;

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader eyebrow="Account" title="Settings" description="Identity, notification preferences and account security." />
      <div className="grid gap-10 lg:grid-cols-2">
        <Panel title="Profile">
          <form action={updateProfileSimpleAction} className="space-y-5 border-t border-line pt-5">
            <Field label="Username" htmlFor="username"><Input id="username" name="username" defaultValue={account.username} required /></Field>
            <Field label="Email" hint="Invite and verification identity" htmlFor="email"><Input id="email" name="email" value={account.email} readOnly /></Field>
            <Field label="Time zone" htmlFor="timezone"><Input id="timezone" name="timezone" defaultValue={account.timezone} required /></Field>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-xs text-ash-400">Email notifications</legend>
              {[
                ["emailOnPostReady", "Post ready for review", account.emailOnPostReady],
                ["emailOnPublish", "Post published", account.emailOnPublish],
                ["emailOnFailure", "Publish failure", account.emailOnFailure],
              ].map(([name, label, checked]) => (
                <label key={String(name)} className="flex items-center gap-2 text-body-sm text-ash-400">
                  <input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} />
                  {label}
                </label>
              ))}
            </fieldset>
            <Button type="submit" variant="primary">Save settings</Button>
          </form>
        </Panel>

        <div className="space-y-10">
          <Panel title="Password">
            <form action={changePasswordSimpleAction} className="space-y-4 border-t border-line pt-5">
              <Field label="Current password" htmlFor="currentPassword"><Input id="currentPassword" name="currentPassword" type="password" required /></Field>
              <Field label="New password" htmlFor="password"><Input id="password" name="password" type="password" required /></Field>
              <Field label="Confirm new password" htmlFor="confirmPassword"><Input id="confirmPassword" name="confirmPassword" type="password" required /></Field>
              <Button type="submit" variant="secondary">Change password</Button>
            </form>
          </Panel>
          <Panel title="Delete account">
            <form action={deleteAccountSimpleAction} className="space-y-4 border-t border-line pt-5">
              <Field label="Password" htmlFor="delete-password"><Input id="delete-password" name="password" type="password" required /></Field>
              <Field label='Type DELETE' htmlFor="confirmation"><Input id="confirmation" name="confirmation" required /></Field>
              <Button type="submit" variant="danger">Delete account</Button>
            </form>
          </Panel>
        </div>
      </div>
    </div>
  );
}
