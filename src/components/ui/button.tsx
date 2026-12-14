import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const buttonVariants = cva(
  [
    "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap",
    "rounded-xs font-medium transition-colors duration-100",
    "disabled:pointer-events-none disabled:opacity-40",
    "[&_svg]:size-3.5 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-lime-400 text-black hover:bg-lime-500",
        secondary: "border border-line-strong bg-transparent text-bone hover:bg-ink-750",
        ghost: "bg-transparent text-ash-400 hover:bg-ink-800 hover:text-bone",
        danger: "border border-clay-400/30 bg-clay-950/40 text-clay-400 hover:border-clay-400/60",
        link: "h-auto bg-transparent p-0 text-bone underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-7 px-2.5 text-body-sm",
        md: "h-[34px] px-3.5 text-body-sm",
        lg: "h-10 px-5 text-sm",
        icon: "size-8",
        "icon-sm": "size-7",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  loadingLabel?: string;
}

export function Button({
  className,
  variant,
  size,
  style,
  loading = false,
  loadingLabel = "Working",
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={{
        ...style,
        ...(variant === "primary" ? { color: "var(--color-ink-950)" } : {}),
      }}
      {...props}
    >
      {loading ? (
        <span className="font-mono text-[10px] uppercase tracking-[0.08em]">{loadingLabel}…</span>
      ) : (
        children
      )}
    </button>
  );
}

export { buttonVariants };
