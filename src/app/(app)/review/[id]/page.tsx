import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { getPost } from "@/services/review";
import { channelCanPublish } from "@/services/channels";
import { AppError } from "@/lib/errors";
import {
  approveAction,
  confirmManualPublishAction,
  deletePostAction,
  publishNowAction,
  rejectAction,
  unscheduleAction,
} from "@/server/actions/review";
import { ReviewEditor } from "@/components/posts/review-editor";
import { CopyButton } from "@/components/posts/copy-button";
import { TagChecklist } from "@/components/posts/tag-checklist";
import { PageHeader } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { Alert } from "@/components/ui/form";
import { env } from "@/lib/config";
import { fullDate, relativeTime, shortDate, datetimeLocalValue } from "@/lib/format";

export const metadata = { title: "Review post" };

export default async function PostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ approved?: string; published?: string; error?: string; publish?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;

  let post;
  try {
    post = await getPost(user.id, id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  const status = post.status;
  const locked = status === "PUBLISHING" || status === "PUBLISHED";
  const canApprove = status === "PENDING_REVIEW" || status === "DRAFT";
  const approved = status === "APPROVED" || status === "SCHEDULED" || status === "FAILED";
  const canPublishApi = Boolean(
    post.channel && channelCanPublish({ status: post.channel.status, scope: post.channel.scope }),
  );

  return (
    <div className="mx-auto max-w-[1280px] space-y-8">
      <PageHeader
        eyebrow="Post"
        title={`Review · ${post.channel?.channelHandle ?? post.channelLabel}`}
        actions={
          <Link href="/review">
            <Button variant="ghost">Back to queue</Button>
          </Link>
        }
        meta={
          <>
            <StatusBadge status={status} />
            <span>
              strategy <span className="text-ash-400">{post.strategy?.name ?? "manual"}</span>
            </span>
            <span>
              created <span className="text-ash-400">{relativeTime(post.createdAt)}</span>
            </span>
            <span>
              approved{" "}
              <span className="text-ash-400">
                {post.approvedAt ? fullDate(post.approvedAt, user.timezone) : "not yet"}
              </span>
            </span>
            {post.publishedAt && (
              <span>
                published <span className="text-ash-400">{fullDate(post.publishedAt, user.timezone)}</span>
              </span>
            )}
            <span>
              chars{" "}
              <span className="text-ash-400">
                {post.content.length}/{env.MAX_POST_CHARS}
              </span>
            </span>
          </>
        }
      />

      {query.approved && <Alert tone="success">Approved. This exact text can now be scheduled or published.</Alert>}
      {query.published === "manual" && (
        <Alert tone="success">Marked as published manually. Recorded with a manual publishing attempt.</Alert>
      )}
      {query.publish === "attempted" && (
        <Alert tone="info">
          Publish attempted. Check the status and attempts below — the API only reports what it actually did.
        </Alert>
      )}
      {query.error && <Alert>{decodeURIComponent(query.error)}</Alert>}
      {post.errorMessage && !query.error && <Alert tone="info">{post.errorMessage}</Alert>}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <section className="min-w-0">
          <ReviewEditor
            postId={post.id}
            initialContent={post.content}
            maxChars={env.MAX_POST_CHARS + 200}
            locked={locked}
            scheduledAt={post.scheduledAt ? datetimeLocalValue(post.scheduledAt) : null}
            timezone={user.timezone}
          />
        </section>

        <aside className="min-w-0 border-line lg:border-l lg:pl-8">
          <div className="mb-3 flex items-center justify-between">
            <p className="eyebrow">Channel preview</p>
            <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ash-600">stored text</span>
          </div>
          <div className="rounded-sm border border-line bg-ink-850 p-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-full bg-lime-950 font-mono text-[10px] text-lime-400 ring-1 ring-lime-400/30">
                {(post.channel?.channelHandle ?? post.channelLabel).replace("@", "").slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-body-sm text-bone">{post.channel?.channelName ?? post.channelLabel}</p>
                <p className="font-mono text-[10px] text-ash-600">
                  {post.channel?.channelHandle ?? "channel"} · preview
                </p>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line break-words text-body-sm leading-relaxed text-bone/90">
              {post.content}
            </p>
          </div>
          <p className="mt-3 font-mono text-[10px] leading-relaxed text-ash-600">
            Preview renders exactly what is stored. Approval is tied to a hash of this text.
          </p>

          <div className="mt-8 space-y-3 border-t border-line pt-5">
            <p className="eyebrow">Actions</p>

            {canApprove && (
              <>
                <form action={approveAction}>
                  <input type="hidden" name="postId" value={post.id} />
                  <Button variant="primary" type="submit" className="w-full">
                    Approve content
                  </Button>
                </form>
                <form action={rejectAction} className="space-y-2 border border-line p-3">
                  <input type="hidden" name="postId" value={post.id} />
                  <label htmlFor="note" className="block text-xs text-ash-400">
                    Reject with a note
                  </label>
                  <input
                    id="note"
                    name="note"
                    maxLength={300}
                    placeholder="Off-brand / too vague"
                    className="h-[30px] w-full rounded-xs border border-line bg-ink-800 px-2 text-body-sm text-bone placeholder:text-ash-500 focus:border-clay-400 focus:outline-none"
                  />
                  <Button variant="danger" type="submit" className="w-full">
                    Reject
                  </Button>
                </form>
              </>
            )}

            {approved && (
              <>
                {canPublishApi ? (
                  <form action={publishNowAction}>
                    <input type="hidden" name="postId" value={post.id} />
                    <Button variant="primary" type="submit" className="w-full">
                      Publish now via API
                    </Button>
                  </form>
                ) : (
                  <p className="border-l border-line-strong bg-ink-850 px-3 py-2 text-body-sm text-ash-400">
                    API publishing is unavailable for this project
                    {post.channel ? ` (${post.channel.status.toLowerCase()})` : ""}. Use the manual flow below.
                  </p>
                )}

                <div className="border border-line p-3">
                  <p className="text-body-sm text-bone">Publish manually</p>
                  <p className="mt-1 text-body-sm text-ash-500">
                    Copy the approved text, paste it into YouTube Community for{" "}
                    <span className="text-ash-400">{post.channel?.channelName ?? post.channelLabel}</span>, then
                    confirm. We can&apos;t verify it for you.
                  </p>
                  <TagChecklist handles={post.mentions} />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <CopyButton text={post.content} />
                    <form action={confirmManualPublishAction}>
                      <input type="hidden" name="postId" value={post.id} />
                      <Button variant="primary" size="sm" type="submit">
                        I&apos;ve published it
                      </Button>
                    </form>
                  </div>
                </div>

                {post.scheduledAt && (
                  <form action={unscheduleAction}>
                    <input type="hidden" name="postId" value={post.id} />
                    <Button variant="ghost" type="submit" className="w-full">
                      Cancel schedule ({shortDate(post.scheduledAt, user.timezone)})
                    </Button>
                  </form>
                )}
              </>
            )}

            {status === "REJECTED" && (
              <p className="text-body-sm text-ash-500">
                Rejected{post.rejectionNote ? ` — ${post.rejectionNote}` : ""}. Kept for history.
              </p>
            )}

            {!post.youtubePostId && !locked && (
              <form action={deletePostAction} className="pt-2">
                <input type="hidden" name="postId" value={post.id} />
                <Button variant="ghost" type="submit" className="w-full text-clay-400 hover:text-clay-400">
                  Delete post
                </Button>
              </form>
            )}
          </div>

          <div className="mt-8 border-t border-line pt-5">
            <p className="eyebrow mb-3">Publishing attempts</p>
            {post.publishingAttempts.length === 0 ? (
              <p className="text-body-sm text-ash-500">None yet.</p>
            ) : (
              <ul className="space-y-2">
                {post.publishingAttempts.map((a) => (
                  <li key={a.id} className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-500">
                    #{a.attemptNo} · {a.method.toLowerCase()} · {a.status.toLowerCase()}
                    {a.youtubePostId ? ` · ${a.youtubePostId}` : ""}
                    {a.errorCode ? ` · ${a.errorCode}` : ""}
                    <span className="text-ash-600"> · {relativeTime(a.startedAt)}</span>
                    {a.errorMessage && (
                      <span className="mt-0.5 block normal-case tracking-normal text-clay-400">
                        {a.errorMessage}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
