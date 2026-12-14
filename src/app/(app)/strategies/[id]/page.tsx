import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { getStrategy } from "@/services/strategies";
import { isUsableChannel, listChannels } from "@/services/channels";
import { deleteStrategyAction, updateStrategyAction } from "@/server/actions/strategies";
import { StrategyForm } from "@/components/strategies/strategy-form";
import { PageHeader, Meta } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/form";
import { relativeTime } from "@/lib/format";
import { AppError } from "@/lib/errors";

export const metadata = { title: "Edit strategy" };

export default async function StrategyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; deleted?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const query = await searchParams;

  let strategy;
  try {
    strategy = await getStrategy(user.id, id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  const channels = (await listChannels(user.id)).filter(
    (c) => isUsableChannel(c.status) || c.id === strategy.channelId,
  );

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <PageHeader
        eyebrow="Strategy"
        title={strategy.name}
        description={strategy.description ?? undefined}
        actions={
          <>
            <Link href={`/generator?strategy=${strategy.id}`}>
              <Button variant="primary">Generate now</Button>
            </Link>
            <Link href="/strategies">
              <Button variant="ghost">All strategies</Button>
            </Link>
          </>
        }
        meta={
          <>
            <Meta label="channel" value={strategy.channel.channelHandle ?? strategy.channel.channelName} />
            <Meta label="posts" value={strategy._count.posts} />
            <Meta label="runs" value={strategy._count.generationRuns} />
            <Meta
              label="next run"
              value={strategy.nextRunAt ? relativeTime(strategy.nextRunAt) : "manual"}
            />
          </>
        }
      />

      {query.created && <Alert tone="success">Strategy created.</Alert>}

      <StrategyForm action={updateStrategyAction} channels={channels} defaults={strategy} />

      <section className="border-t border-clay-400/30 pt-6">
        <h2 className="text-title-sm font-semibold">Delete this strategy</h2>
        <p className="mt-2 max-w-prose text-body-sm text-ash-400">
          Deletes the strategy and stops its schedule. Posts it already generated stay in your history.
        </p>
        <form action={deleteStrategyAction} className="mt-4">
          <input type="hidden" name="strategyId" value={strategy.id} />
          <Button variant="danger" type="submit">
            Delete strategy
          </Button>
        </form>
      </section>
    </div>
  );
}
