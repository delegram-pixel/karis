import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { getOverview } from "@/services/dashboard";
import { markNotificationsReadAction } from "@/server/actions/admin";
import { PageHeader, Panel, StatStrip } from "@/components/ui/page";
import { EmptyState } from "@/components/states/feedback";
import { Button } from "@/components/ui/button";
import { relativeTime, shortDate } from "@/lib/format";

export const metadata = { title: "Overview" };

export default async function OverviewPage() {
  const user = await requireUser();
  const data = await getOverview(user.id);
  const { counts, channels, pendingPosts, upcoming, recentPublished, notifications } = data;

  const connected = channels.filter((c) => c.status === "CONNECTED" || c.status === "MANUAL").length;
  const apiConnected = channels.filter((c) => c.status === "CONNECTED").length;

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow={`Signed in as ${user.username}`}
        title="Overview"
        description={
          connected === 0
            ? "Start by connecting the YouTube channel you post from. Everything else builds on that."
            : "Everything here is read from your workspace — posts, approvals and what is queued to publish."
        }
        actions={
          <>
            <Link href={"/generator"}>
              <Button variant="primary">Generate a post</Button>
            </Link>
            <Link href={"/review"}>
              <Button variant="secondary">Review queue</Button>
            </Link>
          </>
        }
        meta={
          <>
            <span>
              channels <span className="text-ash-400">{connected}</span>
              {apiConnected > 0 && <span className="text-ash-600"> · api {apiConnected}</span>}
            </span>
            <span>
              strategies <span className="text-ash-400">{counts.generated ? "active" : "none"}</span>
            </span>
            <span>
              generated <span className="text-ash-400">{counts.generated}</span>
            </span>
          </>
        }
      />

      <StatStrip
        items={[
          { label: "Awaiting approval", value: counts.pending, tone: "attention" },
          { label: "Approved", value: counts.approved },
          { label: "Scheduled", value: counts.scheduled },
          { label: "Published", value: counts.published },
        ]}
      />

      {connected === 0 && (
        <EmptyState
          eyebrow="Setup"
          title="Add a channel to start the pipeline"
          description="Add the channel with Google, or by hand if you would rather not authorize anything. A manual channel stores no tokens, and everything is published manually — never simulated."
          action={
            <Link href={"/channels"}>
              <Button variant="primary">Add channel</Button>
            </Link>
          }
        />
      )}

      <div className="grid gap-10 lg:grid-cols-2">
        <Panel
          title="Awaiting review"
          action={
            <Link href={"/review"} className="text-body-sm text-ash-400 underline-offset-4 hover:text-bone hover:underline">
              All posts
            </Link>
          }
        >
          {pendingPosts.length === 0 ? (
            <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">
              Nothing waiting. Generate a post or let an active strategy fill the queue.
            </p>
          ) : (
            <ul className="divide-y divide-line/60 border-t border-line/60">
              {pendingPosts.map((post) => (
                <li key={post.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 font-mono text-[10px] text-ash-600">{relativeTime(post.createdAt)}</span>
                  <Link
                    href={`/review/${post.id}`}
                    className="line-clamp-2 min-w-0 flex-1 text-body-sm text-ash-400 hover:text-bone"
                  >
                    {post.content}
                  </Link>
                  <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ash-600">
                    {post.channelLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Upcoming">
          {upcoming.length === 0 ? (
            <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">
              No scheduled posts. Approved posts appear here once you pick a time.
            </p>
          ) : (
            <ul className="divide-y divide-line/60 border-t border-line/60">
              {upcoming.map((post) => (
                <li key={post.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 font-mono text-[10px] text-ash-600">
                    {shortDate(post.scheduledAt)}
                  </span>
                  <Link
                    href={`/review/${post.id}`}
                    className="line-clamp-2 min-w-0 flex-1 text-body-sm text-ash-400 hover:text-bone"
                  >
                    {post.content}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recently published">
          {recentPublished.length === 0 ? (
            <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">
              Nothing published yet. Approved posts you publish (or confirm manually) land here.
            </p>
          ) : (
            <ul className="divide-y divide-line/60 border-t border-line/60">
              {recentPublished.map((post) => (
                <li key={post.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 font-mono text-[10px] text-ash-600">
                    {relativeTime(post.publishedAt)}
                  </span>
                  <Link
                    href={`/review/${post.id}`}
                    className="line-clamp-2 min-w-0 flex-1 text-body-sm text-ash-400 hover:text-bone"
                  >
                    {post.content}
                  </Link>
                  <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ash-600">
                    {post.publishingMethod === "API" ? "api" : "manual"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Notifications"
          action={
            notifications.some((n) => !n.readAt) ? (
              <form action={markNotificationsReadAction}>
                <button type="submit" className="text-body-sm text-ash-400 hover:text-bone">
                  Mark all read
                </button>
              </form>
            ) : null
          }
        >
          <div id="notifications" className="border-t border-line/60">
            {notifications.length === 0 ? (
              <p className="py-6 text-body-sm text-ash-500">No notifications yet.</p>
            ) : (
              <ul className="divide-y divide-line/60">
                {notifications.map((n) => (
                  <li key={n.id} className="flex items-start gap-3 py-3">
                    <span
                      className={`mt-1.5 size-1.5 shrink-0 rounded-full ${n.readAt ? "bg-ash-600" : "bg-lime-400"}`}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="text-body-sm text-bone">{n.title}</p>
                      {n.body && <p className="mt-0.5 line-clamp-2 text-body-sm text-ash-500">{n.body}</p>}
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.06em] text-ash-600">
                        {relativeTime(n.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Channels">
        {channels.length === 0 ? (
          <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">No channels connected.</p>
        ) : (
          <ul className="divide-y divide-line/60 border-t border-line/60">
            {channels.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <span className="grid size-7 place-items-center rounded-full border border-line font-mono text-[9px] text-ash-400">
                  {(c.channelHandle ?? c.channelName).replace("@", "").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-body-sm text-bone">{c.channelName}</p>
                  <p className="font-mono text-[10px] text-ash-600">
                    {c.channelHandle ?? c.youtubeChannelId}
                  </p>
                </div>
                <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.06em] text-ash-500">
                  {c.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

