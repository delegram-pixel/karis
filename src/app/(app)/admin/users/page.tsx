import { requireAdmin } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { reactivateUserAction, suspendUserAction } from "@/server/actions/admin";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { fullDate } from "@/lib/format";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const admin = await requireAdmin();
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      status: true,
      emailVerified: true,
      createdAt: true,
      _count: { select: { posts: true, strategies: true, channels: true } },
    },
    take: 200,
  });

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Suspending an account invalidates its live sessions immediately and blocks publishing."
        meta={
          <>
            <span>
              users <span className="text-ash-400">{users.length}</span>
            </span>
            <span>
              suspended <span className="text-ash-400">{users.filter((u) => u.status === "SUSPENDED").length}</span>
            </span>
          </>
        }
      />

      <Panel dense>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-t border-line text-left">
            <thead>
              <tr className="font-mono text-[9px] uppercase tracking-[0.08em] text-ash-600">
                <th className="py-2 pr-4 font-normal">User</th>
                <th className="py-2 pr-4 font-normal">Role</th>
                <th className="py-2 pr-4 font-normal">Created</th>
                <th className="py-2 pr-4 font-normal">Data</th>
                <th className="py-2 font-normal">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 border-t border-line/60">
              {users.map((user) => (
                <tr key={user.id} className="align-middle">
                  <td className="py-3 pr-4">
                    <p className="text-body-sm text-bone">
                      {user.username}
                      {user.id === admin.id && (
                        <span className="ml-2 font-mono text-[9px] uppercase tracking-[0.06em] text-ash-600">you</span>
                      )}
                    </p>
                    <p className="font-mono text-[10px] text-ash-600">
                      {user.email}
                      {user.emailVerified ? "" : " · unverified"}
                    </p>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-400">
                      {user.role.toLowerCase()}
                    </span>
                    <span
                      className={`ml-2 font-mono text-[9px] uppercase tracking-[0.06em] ${
                        user.status === "ACTIVE" ? "text-lime-400" : "text-clay-400"
                      }`}
                    >
                      {user.status.toLowerCase()}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono text-[10px] text-ash-600">{fullDate(user.createdAt)}</td>
                  <td className="py-3 pr-4 font-mono text-[10px] text-ash-500">
                    {user._count.channels}c · {user._count.strategies}s · {user._count.posts}p
                  </td>
                  <td className="py-3">
                    {user.id !== admin.id &&
                      (user.status === "ACTIVE" ? (
                        <form action={suspendUserAction}>
                          <input type="hidden" name="userId" value={user.id} />
                          <Button variant="danger" size="sm" type="submit">
                            Suspend
                          </Button>
                        </form>
                      ) : (
                        <form action={reactivateUserAction}>
                          <input type="hidden" name="userId" value={user.id} />
                          <Button variant="secondary" size="sm" type="submit">
                            Reactivate
                          </Button>
                        </form>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
