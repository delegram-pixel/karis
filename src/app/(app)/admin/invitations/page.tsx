import { requireAdmin } from "@/lib/auth/require-user";
import { listInvitations, invitationState } from "@/services/invitations";
import { revokeInviteAction } from "@/server/actions/admin";
import { InviteForm } from "@/components/admin/invite-form";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { fullDate } from "@/lib/format";

export const metadata = { title: "Invitations" };

const tone: Record<string, string> = {
  VALID: "border-lime-400/30 bg-lime-950/60 text-lime-400",
  EXPIRED: "border-amber-400/30 bg-amber-950/60 text-amber-400",
  REDEEMED: "border-line text-ash-500",
  REVOKED: "border-clay-400/30 bg-clay-950/60 text-clay-400",
  UNKNOWN: "border-line text-ash-500",
};

export default async function InvitationsPage() {
  const admin = await requireAdmin();
  const invitations = await listInvitations();
  const pending = invitations.filter(
    (i) => invitationState(i) === "VALID",
  ).length;

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow="Administration"
        title="Invitations"
        description="Registration is invite-only. Only admins can issue invitations; every one is single-use and expires."
        meta={
          <>
            <span>
              pending <span className="text-ash-400">{pending}</span>
            </span>
            <span>
              total <span className="text-ash-400">{invitations.length}</span>
            </span>
            <span>
              admin <span className="text-ash-400">{admin.username}</span>
            </span>
          </>
        }
      />

      <Panel title="Invite someone">
        <div className="border-t border-line pt-5">
          <InviteForm />
        </div>
      </Panel>

      <Panel title="All invitations">
        {invitations.length === 0 ? (
          <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">
            No invitations yet. The first one creates your first creator.
          </p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {invitations.map((inv) => {
              const state = invitationState(inv);
              return (
                <li key={inv.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span
                    className={`rounded-xs border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] ${tone[state]}`}
                  >
                    {state.toLowerCase() === "valid" ? "pending" : state.toLowerCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm text-bone">{inv.email}</p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                      invited by {inv.invitedBy.username} ·{" "}
                      {inv.acceptedAt
                        ? `accepted by ${inv.acceptedBy?.username ?? "—"}`
                        : `expires ${fullDate(inv.expiresAt)}`}
                      {inv.note ? ` · ${inv.note}` : ""}
                    </p>
                  </div>
                  {state === "VALID" && (
                    <form action={revokeInviteAction}>
                      <input type="hidden" name="invitationId" value={inv.id} />
                      <Button variant="ghost" size="sm" type="submit">
                        Revoke
                      </Button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
