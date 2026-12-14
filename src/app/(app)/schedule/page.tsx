import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { PageHeader, Panel } from "@/components/ui/page";
import { StatusBadge } from "@/components/ui/status-badge";
import { EmptyState } from "@/components/states/feedback";
import { Button } from "@/components/ui/button";
import { fullDate, relativeTime } from "@/lib/format";

export const metadata = { title: "Publishing Schedule" };

export default async function SchedulePage() {
  const user = await requireUser();

  const [scheduled, approved] = await Promise.all([
    db.post.findMany({
      where: { userId: user.id, status: "SCHEDULED" },
      orderBy: { scheduledAt: "asc" },
      include: { channel: { select: { channelName: true, channelHandle: true } } },
    }),
    db.post.findMany({
      where: { userId: user.id, status: "APPROVED" },
      orderBy: { approvedAt: "desc" },
      take: 20,
      include: { channel: { select: { channelName: true, channelHandle: true } } },
    }),
  ]);

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow="Time zone aware"
        title="Publishing Schedule"
        description="Times shown in your zone. The API path publishes only approved text, once, with retries and a duplicate guard."
        actions={
          <Link href="/review">
            <Button variant="secondary">Review queue</Button>
          </Link>
        }
        meta={
          <>
            <span>
              scheduled <span className="text-ash-400">{scheduled.length}</span>
            </span>
            <span>
              awaiting time <span className="text-ash-400">{approved.length}</span>
            </span>
            <span>
              zone <span className="text-ash-400">{user.timezone}</span>
            </span>
          </>
        }
      />

      <Panel title="Scheduled">
        {scheduled.length === 0 ? (
          <EmptyState
            eyebrow="Nothing queued"
            title="No post has a publish time yet"
            description="Approve a post, then pick a time on its review screen. Until then nothing is sent anywhere."
            action={
              <Link href="/review">
                <Button variant="primary">Open review queue</Button>
              </Link>
            }
          />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {scheduled.map((post) => (
              <li key={post.id} className="flex flex-wrap items-start gap-3 py-4">
                <div className="w-[130px] shrink-0 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-500">
                  {fullDate(post.scheduledAt, user.timezone)}
                </div>
                <Link
                  href={`/review/${post.id}`}
                  className="line-clamp-2 min-w-0 flex-1 text-body-sm text-ash-400 hover:text-bone"
                >
                  {post.content}
                </Link>
                <span className="font-mono text-[10px] text-ash-600">
                  {post.channel?.channelHandle ?? post.channelLabel}
                </span>
                <StatusBadge status={post.status} />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Approved, no time set">
        {approved.length === 0 ? (
          <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">
            Nothing approved and waiting. Approved posts appear here until scheduled.
          </p>
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {approved.map((post) => (
              <li key={post.id} className="flex flex-wrap items-start gap-3 py-4">
                <div className="w-[130px] shrink-0 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-500">
                  {relativeTime(post.approvedAt)}
                </div>
                <Link
                  href={`/review/${post.id}`}
                  className="line-clamp-2 min-w-0 flex-1 text-body-sm text-ash-400 hover:text-bone"
                >
                  {post.content}
                </Link>
                <StatusBadge status={post.status} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
