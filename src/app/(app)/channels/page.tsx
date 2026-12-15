import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { listChannels, isUsableChannel } from "@/services/channels";
import { disconnectChannelAction } from "@/server/actions/admin";
import { youtubeOAuthConfigured } from "@/lib/youtube/oauth";
import { ManualChannelForm } from "@/components/channels/manual-channel-form";
import { env } from "@/lib/config";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/form";
import { EmptyState } from "@/components/states/feedback";
import { fullDate } from "@/lib/format";

export const metadata = { title: "Connected Channels" };

const errors: Record<string, string> = {
  access_denied: "You declined the permission request. Nothing was connected.",
  bad_state: "The authorization expired or did not match. Try connecting again.",
  bad_request: "The authorization response was incomplete. Try again.",
  oauth_not_configured: "YouTube OAuth credentials are not configured on this deployment.",
  channel_taken: "That YouTube channel is already connected to another account.",
  channel_exists: "That channel is already in your workspace.",
  youtube_scope_missing:
    "Google sign-in worked, but YouTube read access was not granted. Add the YouTube read-only scope in Google Cloud Console, then reconnect.",
  connect_failed: "Connecting failed. Try again — nothing was changed.",
};

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const channels = await listChannels(user.id);
  const configured = youtubeOAuthConfigured();
  const usable = channels.filter((c) => isUsableChannel(c.status));

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow="YouTube"
        title="Connected Channels"
        description="Add the channel you post from — with Google, or by hand. A manual channel stores no tokens and can only be published manually. Tokens, when used, are sealed with AES-256-GCM and never sent to the browser."
        actions={
          configured ? (
            <a href="/api/youtube/connect">
              <Button variant="primary">Connect with Google</Button>
            </a>
          ) : (
            <a href="#add-channel">
              <Button variant="primary">Add channel manually</Button>
            </a>
          )
        }
        meta={
          <>
            <span>
              channels <span className="text-ash-400">{usable.length}</span>
            </span>
            <span>
              oauth{" "}
              <span className={configured ? "text-ash-400" : "text-amber-400"}>
                {configured ? "configured" : "not configured"}
              </span>
            </span>
            <span>
              api publishing{" "}
              <span className={env.youtubeCommunityPostsEnabled ? "text-amber-400" : "text-ash-400"}>
                {env.youtubeCommunityPostsEnabled ? "configured · access required" : "manual only"}
              </span>
            </span>
          </>
        }
      />

      {query.connected && <Alert tone="success">Connected {decodeURIComponent(query.connected)}.</Alert>}
      {query.error && <Alert>{errors[query.error] ?? "Something went wrong connecting that channel."}</Alert>}

      {channels.length === 0 ? (
        <EmptyState
          eyebrow="No channel"
          title="Add the channel you post from"
          description={
            configured
              ? "Google gives the API path, including refresh tokens. If you would rather not authorize anything, add the channel by hand — publishing stays manual."
              : "Google OAuth is not configured here, so add the channel by hand. It will be marked manual-only and nothing is simulated."
          }
          action={
            <a href="#add-channel">
              <Button variant="primary">Add channel manually</Button>
            </a>
          }
        />
      ) : (
        <Panel dense>
          <ul className="divide-y divide-line border-t border-line">
            {channels.map((channel) => (
              <li key={channel.id} className="flex flex-wrap items-center gap-4 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-ink-850 font-mono text-[10px] text-ash-400">
                  {(channel.channelHandle ?? channel.channelName).replace("@", "").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-subtitle font-medium text-bone">{channel.channelName}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                    {channel.channelHandle ?? channel.youtubeChannelId} ·{" "}
                    {channel.status === "MANUAL"
                      ? "added manually"
                      : `connected ${fullDate(channel.connectedAt, user.timezone)}`}
                  </p>
                </div>
                <span
                  className={`rounded-xs border px-2 py-[3px] font-mono text-[10px] uppercase tracking-[0.08em] ${
                    channel.status === "CONNECTED"
                      ? "border-lime-400/30 bg-lime-950/60 text-lime-400"
                      : channel.status === "MANUAL"
                        ? "border-line-strong text-ash-400"
                        : channel.status === "NEEDS_RECONNECT"
                          ? "border-amber-400/30 bg-amber-950/60 text-amber-400"
                          : "border-line text-ash-500"
                  }`}
                >
                  {channel.status === "NEEDS_RECONNECT"
                    ? "needs reconnect"
                    : channel.status === "MANUAL"
                      ? "manual"
                      : channel.status.toLowerCase()}
                </span>
                <div className="flex items-center gap-2">
                  {channel.status === "MANUAL" ? (
                    configured && (
                      <a href="/api/youtube/connect">
                        <Button variant="ghost" size="sm">
                          Connect with Google
                        </Button>
                      </a>
                    )
                  ) : (
                    channel.status !== "DISCONNECTED" &&
                    configured && (
                      <a href="/api/youtube/connect">
                        <Button variant="ghost" size="sm">
                          Re-authorize
                        </Button>
                      </a>
                    )
                  )}
                  <form action={disconnectChannelAction}>
                    <input type="hidden" name="channelId" value={channel.id} />
                    <Button variant="danger" size="sm" type="submit">
                      {channel.status === "MANUAL" ? "Remove" : "Disconnect"}
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div id="add-channel" className="scroll-mt-24">
        <Panel title="Add a channel manually">
          <div className="border-t border-line pt-5">
            <ManualChannelForm />
          </div>
        </Panel>
      </div>

      <div className="border-t border-line pt-6">
        <p className="eyebrow mb-3">How publishing works</p>
        <div className="grid gap-6 text-body-sm text-ash-400 md:grid-cols-2">
          <p>
            <span className="text-bone">API path.</span> Only used when this project has actual community-post
            write access and this channel was connected with Google. The backend re-checks approval, channel
            state and the content hash immediately before every attempt. Enabling the API flag does not grant
            YouTube access; the project must be approved and the channel must grant the write scope.
          </p>
          <p>
            <span className="text-bone">Manual path.</span> Copy the approved post, publish it yourself, then
            confirm. It is recorded as manual, and never presented as something the API confirmed. This is the
            default for hand-added channels.
          </p>
        </div>
      </div>
    </div>
  );
}
