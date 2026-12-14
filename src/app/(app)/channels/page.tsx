import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { listChannels } from "@/services/channels";
import { youtubeOAuthConfigured } from "@/lib/youtube/oauth";
import { disconnectChannelAction } from "@/server/actions/admin";
import { PageHeader, Panel } from "@/components/ui/page";
import { EmptyState } from "@/components/states/feedback";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/form";

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  const user = await requireUser();
  const channels = await listChannels(user.id);
  const query = await searchParams;
  const configured = youtubeOAuthConfigured();

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <PageHeader
        eyebrow="YouTube"
        title="Connected Channels"
        description="OAuth tokens are encrypted at rest and are never returned to the browser."
        actions={
          <a href="/api/youtube/connect">
            <Button variant="primary" disabled={!configured}>Connect channel</Button>
          </a>
        }
      />

      {query.connected && <Alert tone="success">Connected {query.connected}.</Alert>}
      {query.error && <Alert tone="error">Connection error: {query.error.replaceAll("_", " ")}.</Alert>}
      {!configured && <Alert tone="info">Set Google OAuth credentials to enable channel connection.</Alert>}

      {channels.length === 0 ? (
        <EmptyState
          eyebrow="No channels"
          title="Connect the channel you publish to"
          description="Karis requests read access for channel discovery. Community-post write access is used only when explicitly enabled by the project."
          action={<a href="/api/youtube/connect"><Button variant="primary" disabled={!configured}>Connect YouTube</Button></a>}
        />
      ) : (
        <Panel title="Channels">
          <ul className="divide-y divide-line border-t border-line">
            {channels.map((channel) => (
              <li key={channel.id} className="flex flex-wrap items-center gap-4 py-5">
                <span className="grid size-10 place-items-center rounded-full border border-line font-mono text-[11px] text-ash-400">
                  {(channel.channelHandle ?? channel.channelName).replace("@", "").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-body-sm text-bone">{channel.channelName}</p>
                  <p className="font-mono text-[10px] text-ash-600">{channel.channelHandle ?? channel.youtubeChannelId}</p>
                </div>
                <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.08em] text-ash-500">{channel.status}</span>
                <form action={disconnectChannelAction}>
                  <input type="hidden" name="channelId" value={channel.id} />
                  <Button type="submit" variant="danger" size="sm">Disconnect</Button>
                </form>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
