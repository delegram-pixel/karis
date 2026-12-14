import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { POST_STATUSES, StatusBadge, type PostStatus } from "@/components/ui/status-badge";
import { PageHeader, Panel } from "@/components/ui/page";
import { EmptyState } from "@/components/states/feedback";
import { Button } from "@/components/ui/button";
import { relativeTime } from "@/lib/format";
import type { PostStatus as DbPostStatus } from "@/generated/prisma/enums";

export const metadata = { title: "Review Queue" };

const FILTERS: { key: string; label: string; status?: DbPostStatus[] }[] = [
  { key: "pending", label: "Pending", status: ["PENDING_REVIEW"] },
  { key: "approved", label: "Approved", status: ["APPROVED"] },
  { key: "scheduled", label: "Scheduled", status: ["SCHEDULED", "PUBLISHING"] },
  { key: "published", label: "Published", status: ["PUBLISHED"] },
  { key: "failed", label: "Failed", status: ["FAILED"] },
  { key: "rejected", label: "Rejected", status: ["REJECTED"] },
  { key: "all", label: "All" },
];

export default async function ReviewQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; rejected?: string; deleted?: string }>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const active = FILTERS.find((f) => f.key === query.status) ?? FILTERS[0]!;

  const posts = await db.post.findMany({
    where: { userId: user.id, ...(active.status ? { status: { in: active.status } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: {
      channel: { select: { channelName: true, channelHandle: true } },
      strategy: { select: { name: true } },
    },
  });

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <PageHeader
        eyebrow="Approval gate"
        title="Review Queue"
        description="Nothing here is publishable until you approve the exact text. Editing an approved post sends it back to pending."
        actions={
          <Link href="/generator">
            <Button variant="primary">Generate a post</Button>
          </Link>
        }
      />

      {query.rejected && <p className="text-body-sm text-ash-400">Post rejected. It stays in history.</p>}
      {query.deleted && <p className="text-body-sm text-ash-400">Post deleted.</p>}

      <div className="flex flex-wrap gap-1 border-b border-line pb-3">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "pending" ? "/review" : `/review?status=${f.key}`}
            className={`rounded-xs px-2.5 py-1.5 text-body-sm transition-colors ${
              active.key === f.key
                ? "bg-ink-850 text-bone"
                : "text-ash-400 hover:bg-ink-900 hover:text-bone"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {posts.length === 0 ? (
        <EmptyState
          eyebrow={active.label}
          title={active.key === "pending" ? "Nothing waiting for approval" : `No ${active.label.toLowerCase()} posts`}
          description={
            active.key === "pending"
              ? "Generated drafts land here. Run the generator, or activate a strategy and let it fill the queue."
              : "Try another filter — the queue keeps every status."
          }
          action={
            <Link href="/generator">
              <Button variant="primary">Generate a post</Button>
            </Link>
          }
        />
      ) : (
        <Panel dense>
          <ul className="divide-y divide-line border-t border-line">
            {posts.map((post) => (
              <li key={post.id} className="py-4">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/review/${post.id}`} className="block">
                      <p className="line-clamp-2 max-w-[80ch] text-body-sm text-bone/90 hover:text-bone">
                        {post.content}
                      </p>
                    </Link>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                      <span>{post.channel?.channelHandle ?? post.channelLabel}</span>
                      <span>{post.strategy?.name ?? "manual"}</span>
                      <span>{relativeTime(post.createdAt)}</span>
                      {post.scheduledAt && <span>scheduled {relativeTime(post.scheduledAt)}</span>}
                      {post.publishAttemptCount > 0 && <span>{post.publishAttemptCount} attempts</span>}
                    </div>
                    {post.errorMessage && (
                      <p className="mt-1 line-clamp-1 text-body-sm text-clay-400">{post.errorMessage}</p>
                    )}
                  </div>
                  <StatusBadge status={post.status as PostStatus} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
        {POST_STATUSES.length} statuses · approval is stored with a content hash
      </p>
    </div>
  );
}
