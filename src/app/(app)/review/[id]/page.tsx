import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { getPost } from "@/services/review";
import { env } from "@/lib/config";
import { PageHeader, Panel } from "@/components/ui/page";
import { StatusBadge, type PostStatus } from "@/components/ui/status-badge";
import { ReviewEditor } from "@/components/posts/review-editor";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/form";
import {
  approveAction,
  confirmManualPublishAction,
  deletePostAction,
  publishNowAction,
  rejectAction,
  unscheduleAction,
} from "@/server/actions/review";

export default async function ReviewPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ approved?: string; published?: string; publish?: string; error?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  let post;
  try {
    post = await getPost(user.id, id);
  } catch {
    notFound();
  }

  const locked = post.status === "PUBLISHING" || post.status === "PUBLISHED";
  const canApprove = post.status === "PENDING_REVIEW" || post.status === "DRAFT";

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <PageHeader
        eyebrow="Post review"
        title="Approval gate"
        description={`${post.channel?.channelName ?? post.channelLabel} · ${post.strategy?.name ?? "Manual post"}`}
      />

      {query.approved && <Alert tone="success">Post approved. It can now be scheduled or published.</Alert>}
      {query.published && <Alert tone="success">Manual publication confirmed.</Alert>}
      {query.publish && <Alert tone="info">Publish attempt started. Refresh for the latest status.</Alert>}
      {query.error && <Alert tone="error">{query.error}</Alert>}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <ReviewEditor
          postId={post.id}
          initialContent={post.content}
          maxChars={env.MAX_POST_CHARS}
          locked={locked}
          scheduledAt={post.scheduledAt?.toISOString().slice(0, 16) ?? null}
          timezone={user.timezone}
        />

        <aside className="space-y-4">
          <Panel title="State">
            <div className="space-y-4 border-t border-line pt-4">
              <StatusBadge status={post.status as PostStatus} />
              <dl className="space-y-2 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                <div className="flex justify-between gap-3"><dt>channel</dt><dd className="text-ash-400">{post.channel?.channelHandle ?? post.channelLabel}</dd></div>
                <div className="flex justify-between gap-3"><dt>strategy</dt><dd className="text-ash-400">{post.strategy?.name ?? "manual"}</dd></div>
                <div className="flex justify-between gap-3"><dt>attempts</dt><dd className="text-ash-400">{post.publishAttemptCount}</dd></div>
              </dl>
              {post.errorMessage && <Alert tone="error">{post.errorMessage}</Alert>}
            </div>
          </Panel>

          <div className="space-y-2">
            {canApprove && (
              <form action={approveAction}>
                <input type="hidden" name="postId" value={post.id} />
                <Button type="submit" variant="primary" className="w-full">Approve exact text</Button>
              </form>
            )}
            {post.status === "APPROVED" && (
              <form action={publishNowAction}>
                <input type="hidden" name="postId" value={post.id} />
                <Button type="submit" variant="secondary" className="w-full">Publish now</Button>
              </form>
            )}
            {post.status === "SCHEDULED" && (
              <form action={unscheduleAction}>
                <input type="hidden" name="postId" value={post.id} />
                <Button type="submit" variant="secondary" className="w-full">Unschedule</Button>
              </form>
            )}
            {(post.status === "APPROVED" || post.status === "SCHEDULED" || post.status === "FAILED") && (
              <form action={confirmManualPublishAction}>
                <input type="hidden" name="postId" value={post.id} />
                <Button type="submit" variant="secondary" className="w-full">Mark manually published</Button>
              </form>
            )}
            {!locked && (
              <form action={rejectAction} className="space-y-2">
                <input type="hidden" name="postId" value={post.id} />
                <input name="note" className="h-9 w-full rounded-xs border border-line bg-ink-800 px-3 text-body-sm text-bone" placeholder="Optional rejection note" />
                <Button type="submit" variant="danger" className="w-full">Reject</Button>
              </form>
            )}
            {!locked && (
              <form action={deletePostAction}>
                <input type="hidden" name="postId" value={post.id} />
                <Button type="submit" variant="ghost" className="w-full">Delete</Button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
