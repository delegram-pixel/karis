import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { isUsableChannel, listChannels } from "@/services/channels";
import { createStrategyAction } from "@/server/actions/strategies";
import { StrategyForm } from "@/components/strategies/strategy-form";
import { PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/states/feedback";
import { Button } from "@/components/ui/button";

export const metadata = { title: "New strategy" };

export default async function NewStrategyPage() {
  const user = await requireUser();
  const channels = (await listChannels(user.id)).filter((c) => isUsableChannel(c.status));

  if (channels.length === 0) {
    return (
      <div className="mx-auto max-w-[1180px]">
        <EmptyState
          eyebrow="Prerequisite"
          title="Connect a channel first"
          description="Strategies belong to a channel. Connect one, then come back."
          action={
            <Link href="/channels">
              <Button variant="primary">Connect channel</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <PageHeader
        eyebrow="New"
        title="Create a strategy"
        description="This brief is sent to the model on every generation. Specific beats clever."
        actions={
          <Link href="/strategies">
            <Button variant="ghost">Cancel</Button>
          </Link>
        }
      />
      <StrategyForm action={createStrategyAction} channels={channels} submitLabel="Create strategy" />
    </div>
  );
}
