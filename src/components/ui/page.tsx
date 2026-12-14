import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="border-b border-line pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="mt-2 text-title font-semibold text-balance">{title}</h1>
          {description && <p className="mt-2 max-w-prose text-body-sm text-ash-400">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {meta && (
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
          {meta}
        </div>
      )}
    </header>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
  dense,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  dense?: boolean;
}) {
  return (
    <section className={cn("border-t border-line", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 py-3">
          {title && <h2 className="text-body-sm font-medium text-bone">{title}</h2>}
          {action}
        </div>
      )}
      <div className={cn(dense ? "" : "pb-2")}>{children}</div>
    </section>
  );
}

export function StatStrip({
  items,
}: {
  items: { label: string; value: number | string; href?: string; tone?: "default" | "attention" }[];
}) {
  return (
    <dl className="grid grid-cols-2 divide-line border-y border-line sm:grid-cols-4 sm:divide-x">
      {items.map((item) => (
        <div key={item.label} className="px-1 py-5 first:pl-0 sm:px-5 sm:first:pl-0">
          <dt className="eyebrow">{item.label}</dt>
          <dd
            className={cn(
              "mt-2 font-display text-title font-semibold tabular-nums",
              item.tone === "attention" && item.value !== 0 && item.value !== "0" && "text-amber-400",
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span className="text-ash-600">{label}</span>
      <span className="text-ash-400">{value}</span>
    </span>
  );
}
