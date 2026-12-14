import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { listStrategies } from "@/services/strategies";
import { listChannels } from "@/services/channels";
import { isUsableChannel } from "@/services/channels";
import { toggleStrategyAction, duplicateStrategyAction } from "@/server/actions/strategies";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states/feedback";
import { relativeTime } from "@/lib/format";

export const metadata = { title: "Content Strategies" };

const frequencies: Record<string, string> = {
  MANUAL: "manual",
  EVERY_6H: "every 6h",
  DAILY: "daily",
  WEEKLY: "weekly",
};

export default async function StrategiesPage() {
  const user = await requireUser();
  const [strategies, channels] = await Promise.all([listStrategies(user.id), listChannels(user.id)]);
  const usable = channels.filter((c) => isUsableChannel(c.status));

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow="Voice & instructions"
        title="Content Strategies"
        description="A strategy is the saved brief: instructions, tone, hashtags, mentions and cadence. Every generation reads one."
        actions={
          usable.length > 0 ? (
            <Link href="/strategies/new">
              <Button variant="primary">New strategy</Button>
            </Link>
          ) : null
        }
        meta={
          <>
            <span>
              strategies <span className="text-ash-400">{strategies.length}</span>
            </span>
            <span>
              active <span className="text-ash-400">{strategies.filter((s) => s.isActive).length}</span>
            </span>
            <span>
              channels <span className="text-ash-400">{usable.length}</span>
            </span>
          </>
        }
      />

      {usable.length === 0 ? (
        <EmptyState
          eyebrow="Prerequisite"
          title="A strategy needs a connected channel"
          description="Connect the YouTube channel these posts belong to. Handles, avatar and publishing checks all come from that channel."
          action={
            <Link href="/channels">
              <Button variant="primary">Connect channel</Button>
            </Link>
          }
        />
      ) : strategies.length === 0 ? (
        <EmptyState
          eyebrow="Nothing yet"
          title="Write your first strategy"
          description="Keep instructions specific: who is speaking, what they post about, what to avoid. Vague prompts produce generic posts."
          action={
            <Link href="/strategies/new">
              <Button variant="primary">Create strategy</Button>
            </Link>
          }
        />
      ) : (
        <Panel dense>
          <ul className="divide-y divide-line border-t border-line">
            {strategies.map((s) => (
              <li key={s.id} className="group flex flex-wrap items-start gap-x-6 gap-y-3 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link href={`/strategies/${s.id}`} className="truncate text-subtitle font-medium text-bone hover:underline">
                      {s.name}
                    </Link>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xs border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] ${
                        s.isActive
                          ? "border-lime-400/30 bg-lime-950/60 text-lime-400"
                          : "border-line text-ash-500"
                      }`}
                    >
                      <span className={`size-1 rounded-full ${s.isActive ? "bg-lime-400" : "bg-ash-600"}`} />
                      {s.isActive ? "active" : "paused"}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 max-w-[70ch] text-body-sm text-ash-500">
                    {s.description || s.instructions}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                    <span>{s.channel.channelHandle ?? s.channel.channelName}</span>
                    <span>{frequencies[s.generationFrequency]}</span>
                    <span>{s.postsPerRun}/run</span>
                    <span>{s._count.posts} posts</span>
                    <span>updated {relativeTime(s.updatedAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Link href={`/strategies/${s.id}`}>
                    <Button variant="ghost" size="sm">
                      Edit
                    </Button>
                  </Link>
                  <form action={duplicateStrategyAction}>
                    <input type="hidden" name="strategyId" value={s.id} />
                    <Button variant="ghost" size="sm" type="submit">
                      Duplicate
                    </Button>
                  </form>
                  <form action={toggleStrategyAction}>
                    <input type="hidden" name="strategyId" value={s.id} />
                    <input type="hidden" name="active" value={String(!s.isActive)} />
                    <Button variant="ghost" size="sm" type="submit">
                      {s.isActive ? "Pause" : "Activate"}
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
