"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/cn";
import { buttonVariants } from "@/components/ui/button";

/** Button that disables itself and swaps its label while the action runs. */
export function SubmitButton({
  children,
  pendingLabel = "Working",
  variant = "primary",
  className,
  style,
  ...props
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || props.disabled}
      aria-busy={pending || undefined}
      style={{
        ...style,
        ...(variant === "primary" ? { color: "var(--color-ink-950)" } : {}),
      }}
      className={cn(buttonVariants({ variant, size: "md" }), "disabled:opacity-50", className)}
      {...props}
    >
      {pending ? (
        <span className="font-mono text-[10px] uppercase tracking-[0.08em]">{pendingLabel}…</span>
      ) : (
        children
      )}
    </button>
  );
}

export function Alert({
  tone = "error",
  children,
  className,
}: {
  tone?: "error" | "success" | "info";
  children: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  const styles =
    tone === "error"
      ? "border-l-clay-400 bg-clay-950/40 text-clay-400"
      : tone === "success"
        ? "border-l-lime-400 bg-lime-950/40 text-lime-400"
        : "border-l-line-strong bg-ink-850 text-ash-400";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cn("border-l px-3 py-2 text-body-sm", styles, className)}>
      {children}
    </p>
  );
}
