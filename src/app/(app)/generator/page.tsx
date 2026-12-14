import Link from "next/link";
import { requireUser } from "@/lib/auth/require-user";
import { listStrategies } from "@/services/strategies";
import { isUsableChannel } from "@/services/channels";
import { db } from "@/lib/db";
import { env } from "@/lib/config";
import { GeneratorForm } from "@/components/generator/generator-form";
import { PageHeader, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states/feedback";
import { relativeTime } from "@/lib/format";

export const metadata = { title: "Post Generator" };

export default async function GeneratorPage({
  searchParams,
}: {
  searchParams: Promise<{ strategy?: string }>;
}) {
  const user = await requireUser();
  const { strategy: preselected } = await searchParams;

  const [strategies, account, recentRuns, runsToday] = await Promise.all([
    listStrategies(user.id),
    db.user.findUnique({ where: { id: user.id }, select: { dailyGenerationLimit: true } }),
    db.generationRun.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { strategy: { select: { name: true } } },
    }),
    db.generationRun.count({
      where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 86_400_000) } },
    }),
  ]);

  const usable = strategies.filter((s) => isUsableChannel(s.channel.status));
  const limit = account?.dailyGenerationLimit ?? 5;
  const configured = Boolean(env.GEMINI_API_KEY);
  const blocked = !configured || runsToday >= limit || usable.length === 0;
  const reason = !configured
    ? "Content generation is not configured — set GEMINI_API_KEY to enable it."
    : usable.length === 0
      ? "Create a strategy (and connect a channel) before generating."
      : runsToday >= limit
        ? `Daily limit reached (${limit}). It resets on a rolling 24-hour window.`
        : undefined;

  return (
    <div className="mx-auto max-w-[1180px] space-y-10">
      <PageHeader
        eyebrow="Manual generation"
        title="Post Generator"
        description="Runs one strategy right now, with an optional extra instruction that only applies to this draft."
        actions={
          <Link href="/review">
            <Button variant="secondary">Review queue</Button>
          </Link>
        }
        meta={
          <>
            <span>
              used today <span className="text-ash-400">{runsToday}/{limit}</span>
            </span>
            <span>
              model <span className="text-ash-400">{env.GEMINI_MODEL}</span>
            </span>
            <span>
              max chars <span className="text-ash-400">{env.MAX_POST_CHARS}</span>
            </span>
          </>
        }
      />

      {usable.length === 0 ? (
        <EmptyState
          eyebrow="Prerequisite"
          title="No usable strategy yet"
          description="A strategy holds the instructions, tone and handles. Create one, then generate from it."
          action={
            <Link href="/strategies/new">
              <Button variant="primary">Create strategy</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <GeneratorForm
              strategies={usable.map((s) => ({
                id: s.id,
                name: s.name,
                channelLabel: s.channel.channelHandle ?? s.channel.channelName,
                isActive: s.isActive,
              }))}
              selected={preselected}
              disabled={blocked}
              disabledReason={reason}
            />
          </div>

          <Panel title="Recent runs" className="lg:border-l lg:pl-6">
            {recentRuns.length === 0 ? (
              <p className="border-t border-line/60 py-6 text-body-sm text-ash-500">
                No generations yet. The first one appears here with its token usage.
              </p>
            ) : (
              <ul className="divide-y divide-line/60 border-t border-line/60">
                {recentRuns.map((run) => (
                  <li key={run.id} className="flex items-start gap-3 py-3">
                    <span
                      className={`mt-1 size-1.5 rounded-full ${
                        run.status === "SUCCEEDED"
                          ? "bg-lime-400"
                          : run.status === "FAILED"
                            ? "bg-clay-400"
                            : "bg-amber-400"
                      }`}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="truncate text-body-sm text-bone">{run.strategy.name}</p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                        {run.trigger.toLowerCase()} · {run.status.toLowerCase()} ·{" "}
                        {run.outputTokens ? `${run.outputTokens} tok` : "—"} · {relativeTime(run.createdAt)}
                      </p>
                      {run.errorMessage && (
                        <p className="mt-1 line-clamp-2 text-body-sm text-clay-400">{run.errorMessage}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
