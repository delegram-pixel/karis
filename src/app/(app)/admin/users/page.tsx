import { requireAdmin } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { suspendUserAction, reactivateUserAction } from "@/server/actions/admin";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";

export default async function AdminUsersPage() {
  const admin = await requireAdmin();
  const users = await db.user.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, username: true, email: true, role: true, status: true, emailVerified: true, createdAt: true } });

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <PageHeader eyebrow="Administration" title="Users" description="Registered accounts and account status." />
      <Panel title="Registered users">
        <ul className="divide-y divide-line border-t border-line">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-body-sm text-bone">{user.username}</p>
                <p className="font-mono text-[9px] text-ash-600">{user.email} · {user.role} · {user.status} · {user.emailVerified ? "verified" : "unverified"}</p>
              </div>
              {user.id !== admin.id && (
                user.status === "ACTIVE" ? (
                  <form action={suspendUserAction}><input type="hidden" name="userId" value={user.id} /><Button type="submit" variant="danger" size="sm">Suspend</Button></form>
                ) : (
                  <form action={reactivateUserAction}><input type="hidden" name="userId" value={user.id} /><Button type="submit" variant="secondary" size="sm">Reactivate</Button></form>
                )
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
