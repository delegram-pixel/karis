import { requireAdmin } from "@/lib/auth/require-user";
import { listInvitations } from "@/services/invitations";
import { createInviteSimpleAction, revokeInviteAction } from "@/server/actions/admin";
import { PageHeader, Panel } from "@/components/ui/page";
import { Field, Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default async function InvitationsPage() {
  await requireAdmin();
  const invitations = await listInvitations();

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader eyebrow="Administration" title="Invitations" description="Create and revoke invite-only registration links." />
      <Panel title="Create invitation">
        <form action={createInviteSimpleAction} className="grid gap-4 border-t border-line pt-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Email" htmlFor="invite-email"><Input id="invite-email" name="email" type="email" required /></Field>
          <Field label="Note" htmlFor="invite-note"><Input id="invite-note" name="note" /></Field>
          <Button type="submit" variant="primary">Send invite</Button>
        </form>
      </Panel>
      <Panel title="Invitation history">
        <ul className="divide-y divide-line border-t border-line">
          {invitations.map((invite) => {
            const state = invite.revokedAt ? "revoked" : invite.acceptedAt ? "accepted" : invite.expiresAt <= new Date() ? "expired" : "pending";
            return (
              <li key={invite.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm text-bone">{invite.email}</p>
                  <p className="font-mono text-[9px] uppercase text-ash-600">{invite.invitedBy.username} · {state}</p>
                </div>
                {state === "pending" && (
                  <form action={revokeInviteAction}>
                    <input type="hidden" name="invitationId" value={invite.id} />
                    <Button type="submit" variant="danger" size="sm">Revoke</Button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
