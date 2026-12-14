"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { logoutAction } from "@/server/actions/session";

type NavItem = { href: string; label: string; count?: number };

const primary: NavItem[] = [
  { href: "/overview", label: "Overview" },
  { href: "/strategies", label: "Content Strategies" },
  { href: "/generator", label: "Post Generator" },
  { href: "/review", label: "Review Queue" },
  { href: "/schedule", label: "Publishing Schedule" },
  { href: "/channels", label: "Connected Channels" },
  { href: "/settings", label: "Settings" },
];

const adminNav: NavItem[] = [
  { href: "/admin/invitations", label: "Invitations" },
  { href: "/admin/users", label: "Users" },
];

export function Shell({
  username,
  role,
  unread,
  pendingReview,
  channel,
  children,
}: {
  username: string;
  role: "USER" | "ADMIN";
  unread: number;
  pendingReview: number;
  channel: { name: string; handle: string | null } | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => setOpen(false), [pathname]);

  const withCounts = (items: NavItem[]): NavItem[] =>
    items.map((i) => (i.href === "/review" ? { ...i, count: pendingReview } : i));

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const nav = (
    <>
      <div className="flex h-topbar items-center gap-2.5 border-b border-line px-5">
        <Link href="/overview" className="flex items-center gap-2.5">
          <span className="grid size-6 place-items-center rounded-xs border border-lime-400/60 font-mono text-[10px] text-lime-400">
            K
          </span>
          <span className="font-display text-sm font-semibold tracking-tight">Karis</span>
        </Link>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.1em] text-ash-600">
          {role === "ADMIN" ? "admin" : "creator"}
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-6">
        <p className="eyebrow px-2 pb-2">Workspace</p>
        {withCounts(primary).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "group relative flex items-center gap-3 border-l-2 border-transparent py-2 pl-3 pr-2 text-body-sm transition-colors",
              isActive(item.href)
                ? "border-lime-400 bg-ink-850 text-bone"
                : "text-ash-400 hover:bg-ink-900 hover:text-bone",
            )}
          >
            {item.label}
            {!!item.count && (
              <span className="ml-auto rounded-xs border border-amber-400/30 bg-amber-950/60 px-1.5 py-0.5 font-mono text-[9px] text-amber-400">
                {item.count}
              </span>
            )}
          </Link>
        ))}

        {role === "ADMIN" && (
          <>
            <p className="eyebrow px-2 pb-2 pt-6">Administration</p>
            {adminNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group relative flex items-center gap-3 border-l-2 border-transparent py-2 pl-3 pr-2 text-body-sm transition-colors",
                  isActive(item.href)
                    ? "border-lime-400 bg-ink-850 text-bone"
                    : "text-ash-400 hover:bg-ink-900 hover:text-bone",
                )}
              >
                {item.label}
              </Link>
            ))}
          </>
        )}
      </nav>

      <div className="border-t border-line px-3 py-4">
        <div className="mb-3 flex items-center justify-between px-2">
          <div className="min-w-0">
            <p className="truncate text-body-sm text-bone">{username}</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">signed in</p>
          </div>
          <Link
            href="/overview#notifications"
            className="relative grid size-7 place-items-center rounded-xs border border-line text-ash-400 hover:text-bone"
            aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
          >
            <span aria-hidden>·</span>
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 size-2 rounded-full bg-lime-400" aria-hidden />
            )}
          </Link>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full rounded-xs border border-line px-3 py-1.5 text-left text-body-sm text-ash-400 hover:border-line-strong hover:text-bone"
          >
            Sign out
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="hidden flex-col border-r border-line bg-ink-900 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        {nav}
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex h-topbar items-center gap-3 border-b border-line bg-ink-950/90 px-4 backdrop-blur md:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid size-8 place-items-center rounded-xs border border-line text-ash-400 lg:hidden"
            aria-label="Open navigation"
          >
            <span aria-hidden>≡</span>
          </button>

          <Breadcrumb pathname={pathname} />

          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/channels"
              className="hidden items-center gap-2 rounded-xs border border-line px-2.5 py-1.5 sm:flex"
            >
              <span className="size-1.5 rounded-full bg-lime-400/80" aria-hidden />
              <span className="text-body-sm text-ash-400">
                {channel ? channel.handle ?? channel.name : "No channel"}
              </span>
            </Link>
            <Link
              href="/overview#notifications"
              className="relative grid size-8 place-items-center rounded-xs border border-line text-ash-400 hover:text-bone"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
            >
              <span aria-hidden className="font-mono text-[11px]">{unread > 0 ? unread : "—"}</span>
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 pb-20 pt-8 md:px-8 md:pt-10">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          />
          <aside className="relative flex h-full w-[280px] flex-col border-r border-line bg-ink-900">
            {nav}
          </aside>
        </div>
      )}
    </div>
  );
}

const labels: Record<string, string> = {
  overview: "Overview",
  strategies: "Content Strategies",
  generator: "Post Generator",
  review: "Review Queue",
  schedule: "Publishing Schedule",
  channels: "Connected Channels",
  settings: "Settings",
  admin: "Administration",
  invitations: "Invitations",
  users: "Users",
  design: "Design reference",
};

function Breadcrumb({ pathname }: { pathname: string }) {
  const parts = pathname.split("/").filter(Boolean);
  return (
    <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
      <Link href="/overview" className="text-ash-600 hover:text-ash-400">
        karis
      </Link>
      {parts.map((part, i) => (
        <React.Fragment key={`${part}-${i}`}>
          <span className="text-ash-600">/</span>
          <span className={i === parts.length - 1 ? "truncate text-ash-400" : "truncate text-ash-600"}>
            {labels[part] ?? (part.length > 12 ? `${part.slice(0, 8)}…` : part)}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
}
