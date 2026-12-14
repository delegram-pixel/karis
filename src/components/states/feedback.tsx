import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function EmptyState({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-line pt-7", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 max-w-[34ch] text-balance text-title-sm font-semibold text-bone">{title}</h2>
      <p className="mt-2 max-w-[52ch] text-body-sm text-ash-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}

export function ErrorNote({
  title,
  detail,
  action,
  className,
}: {
  title: string;
  detail: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-1 border-l border-clay-400 bg-ink-850 px-4 py-3",
        className,
      )}
    >
      <p className="text-body-sm font-medium text-bone">{title}</p>
      <p className="text-body-sm text-ash-400">{detail}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
