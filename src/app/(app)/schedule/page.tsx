import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/ui/page";
import { EmptyState } from "@/components/states/feedback";
import { Button } from "@/components/ui/button";
import { relativeTime } from "@/lib/format";

export default async function SchedulePage() {
  const user = await requireUser();
  const [approved, scheduled, published] = await Promise.all([
    db.post.findMany({ where: { userId: user.id, status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.post.findMany({ where: { userId: user.id, status: "SCHEDULED" }, orderBy: { scheduledAt: "asc" }, take: 100 }),
    db.post.findMany({ where: { userId: user.id, status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take: 20 }),
  ]);

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader eyebrow="Publishing schedule" title="Schedule" description="Approved posts can be timed or published manually." />
      {scheduled.length === 0 ? (
        <EmptyState eyebrow="Upcoming" title="Nothing scheduled" description="Approve a post, choose a date and time, and it will appear here." action={<Link href="/review?status=approved"><Button variant="primary">View approved posts</Button></Link>} />
      ) : (
        <Panel title="Upcoming">
          <ul className="divide-y divide-line border-t border-line">
            {scheduled.map((post) => (
              <li key={post.id} className="flex gap-4 py-4">
                <span className="shrink-0 font-mono text-[10px] text-amber-400">{post.scheduledAt ? new Date(post.scheduledAt).toLocaleString() : "unscheduled"}</span>
                <Link href={`/review/${post.id}`} className="line-clamp-2 text-body-sm text-bone/90 hover:text-bone">{post.content}</Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-10 lg:grid-cols-2">
        <Panel title={`Approved (${approved.length})`}>
          {approved.length === 0 ? <p className="border-t border-line py-5 text-body-sm text-ash-500">No approved posts waiting.</p> : (
            <ul className="divide-y divide-line border-t border-line">{approved.map((post) => <li key={post.id} className="py-3"><Link href={`/review/${post.id}`} className="line-clamp-2 text-body-sm text-bone/90 hover:text-bone">{post.content}</Link></li>)}</ul>
          )}
        </Panel>
        <Panel title="Recent publications">
          {published.length === 0 ? <p className="border-t border-line py-5 text-body-sm text-ash-500">No publications yet.</p> : (
            <ul className="divide-y divide-line border-t border-line">{published.map((post) => <li key={post.id} className="flex gap-3 py-3"><span className="font-mono text-[10px] text-ash-600">{relativeTime(post.publishedAt)}</span><span className="line-clamp-2 text-body-sm text-bone/90">{post.content}</span></li>)}</ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
