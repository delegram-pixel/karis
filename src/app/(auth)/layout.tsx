import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      {/* editorial panel — the only place serif type is allowed */}
      <aside className="relative hidden flex-col justify-between border-r border-line bg-ink-900 p-10 lg:flex xl:p-14">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-xs border border-lime-400/60 font-mono text-[11px] text-lime-400">
            K
          </span>
          <span className="font-display text-sm font-semibold tracking-tight">Karis</span>
        </Link>

        <div className="max-w-[34ch]">
          <p className="eyebrow">Invite only</p>
          <h1 className="mt-4 font-editorial text-display-lg italic leading-[1.02] text-bone">
            Write like the person behind the channel.
          </h1>
          <p className="mt-6 text-body-sm leading-relaxed text-ash-400">
            Strategies hold the voice. The generator drafts. You approve the exact text before anything reaches
            YouTube — always.
          </p>
        </div>

        <dl className="grid grid-cols-3 gap-4 border-t border-line pt-6 font-mono text-[10px] uppercase tracking-[0.08em] text-ash-600">
          <div>
            <dt>Approval</dt>
            <dd className="mt-1 text-ash-400">explicit</dd>
          </div>
          <div>
            <dt>Tokens</dt>
            <dd className="mt-1 text-ash-400">sealed</dd>
          </div>
          <div>
            <dt>Publishing</dt>
            <dd className="mt-1 text-ash-400">never unverified</dd>
          </div>
        </dl>
      </aside>

      <main className="flex flex-col justify-center px-6 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-[380px]">
          <Link href="/" className="mb-10 flex items-center gap-2.5 lg:hidden">
            <span className="grid size-6 place-items-center rounded-xs border border-lime-400/60 font-mono text-[10px] text-lime-400">
              K
            </span>
            <span className="font-display text-sm font-semibold">Karis</span>
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
