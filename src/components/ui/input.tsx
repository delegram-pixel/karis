import * as React from "react";
import { cn } from "@/lib/cn";

const base =
  "w-full rounded-xs border border-line bg-ink-800 px-3 text-body-sm text-bone " +
  "transition-colors duration-100 placeholder:text-ash-500 " +
  "hover:border-line-strong focus:border-lime-400 focus:outline-none " +
  "disabled:cursor-not-allowed disabled:opacity-50 " +
  "aria-[invalid=true]:border-clay-400";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, "h-[34px]", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-24 resize-y py-2 leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(base, "h-[34px] appearance-none pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="flex items-baseline gap-1 text-xs text-ash-400">
        {label}
        {required && <span className="text-clay-400">*</span>}
        {hint && <span className="ml-auto font-mono text-[10px] text-ash-600">{hint}</span>}
      </label>
      {children}
      {error && (
        <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-clay-400">{error}</p>
      )}
    </div>
  );
}
