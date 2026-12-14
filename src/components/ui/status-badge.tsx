import { cn } from "@/lib/cn";

export const POST_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHING",
  "PUBLISHED",
  "REJECTED",
  "FAILED",
] as const;

export type PostStatus = (typeof POST_STATUSES)[number];

const tone: Record<PostStatus, { label: string; box: string; dot: string }> = {
  DRAFT: {
    label: "Draft",
    box: "border-line text-ash-400 bg-ink-800/60",
    dot: "bg-ash-500",
  },
  PENDING_REVIEW: {
    label: "Pending review",
    box: "border-amber-400/25 text-amber-400 bg-amber-950/60",
    dot: "bg-amber-400",
  },
  APPROVED: {
    label: "Approved",
    box: "border-lime-400/30 text-lime-400 bg-lime-950/70",
    dot: "bg-lime-400",
  },
  SCHEDULED: {
    label: "Scheduled",
    box: "border-line-strong text-ash-400 bg-transparent",
    dot: "bg-amber-400/70",
  },
  PUBLISHING: {
    label: "Publishing",
    box: "border-lime-400/25 text-lime-400 bg-lime-950/40",
    dot: "bg-lime-400 animate-pulse",
  },
  PUBLISHED: {
    label: "Published",
    box: "border-mint-400/25 text-mint-400 bg-mint-950/60",
    dot: "bg-mint-400",
  },
  REJECTED: {
    label: "Rejected",
    box: "border-line text-ash-500 bg-transparent",
    dot: "bg-ash-600",
  },
  FAILED: {
    label: "Failed",
    box: "border-clay-400/30 text-clay-400 bg-clay-950/60",
    dot: "bg-clay-400",
  },
};

export function StatusBadge({
  status,
  className,
  short = false,
}: {
  status: PostStatus;
  className?: string;
  short?: boolean;
}) {
  const t = tone[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xs border px-2 py-[3px]",
        "font-mono text-[10px] uppercase leading-none tracking-[0.08em]",
        t.box,
        className,
      )}
    >
      <span className={cn("size-1 shrink-0 rounded-full", t.dot)} aria-hidden />
      {short ? status : t.label}
    </span>
  );
}
