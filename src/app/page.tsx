import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/require-user";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { POST_STATUSES, StatusBadge } from "@/components/ui/status-badge";
import { EmptyState, ErrorNote } from "@/components/states/feedback";

const nav = [
  { id: "type", label: "Typography" },
  { id: "color", label: "Color" },
  { id: "controls", label: "Controls" },
  { id: "status", label: "Status" },
  { id: "composition", label: "Composition" },
  { id: "states", label: "States" },
];

const swatches = [
  { name: "ink-950", hex: "#08090A", role: "Canvas" },
  { name: "ink-900", hex: "#0B0C0D", role: "Rail / topbar" },
  { name: "ink-850", hex: "#111214", role: "Panel" },
  { name: "ink-800", hex: "#16181A", role: "Input" },
  { name: "line", hex: "#26282B", role: "Hairline" },
  { name: "bone", hex: "#F2F1EC", role: "Text" },
  { name: "ash-400", hex: "#9B9B95", role: "Secondary text" },
  { name: "lime-400", hex: "#D6FB4F", role: "Action" },
  { name: "amber-400", hex: "#E3B163", role: "Pending" },
  { name: "clay-400", hex: "#E2745F", role: "Failure" },
  { name: "mint-400", hex: "#8AD6BE", role: "Published" },
  { name: "violet-400", hex: "#A99CF5", role: "API" },
];

function Section({
  id,
  index,
  title,
  note,
  children,
}: {
  id: string;
  index: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-12">
      <div className="mb-8 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <span className="font-mono text-[10px] tracking-[0.08em] text-ash-600">{index}</span>
        <h2 className="text-title-sm font-semibold">{title}</h2>
        {note && (
          <span className="hidden max-w-[46ch] text-right text-body-sm text-ash-500 md:ml-auto md:block">
            {note}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) redirect(user.emailVerified ? "/overview" : "/verify-email");
  redirect("/login");
  return (
    <div className="min-h-dvh bg-ink-950">
      <header className="sticky top-0 z-10 flex h-topbar items-center gap-4 border-b border-line bg-ink-950/90 px-6 backdrop-blur">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-6 place-items-center rounded-xs border border-lime-400/60 font-mono text-[10px] text-lime-400">
            K
          </span>
          <span className="font-display text-sm font-semibold tracking-tight">Karis</span>
        </Link>
        <span className="text-ash-600">/</span>
        <span className="text-body-sm text-ash-400">Design reference</span>
        <span className="ml-auto hidden items-center gap-2 sm:flex">
          <StatusBadge status="DRAFT" />
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash-600">
            Phase 2 · not shipped
          </span>
        </span>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        <aside className="sticky top-topbar hidden h-[calc(100dvh-var(--spacing-topbar))] w-[220px] shrink-0 flex-col border-r border-line px-4 py-8 lg:flex">
          <p className="eyebrow px-2">Contents</p>
          <nav className="mt-4 flex flex-col">
            {nav.map((item, i) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="group flex items-center gap-3 border-l border-transparent py-2 pl-2 text-body-sm text-ash-400 transition-colors hover:border-lime-400 hover:text-bone"
              >
                <span className="font-mono text-[10px] text-ash-600 group-hover:text-lime-400">
                  0{i + 1}
                </span>
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto border-t border-line pt-4">
            <p className="font-mono text-[10px] uppercase leading-relaxed tracking-[0.06em] text-ash-600">
              Bricolage · Inter Tight
              <br />
              JetBrains Mono · Instrument
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-6 pb-24 pt-14 md:px-10 lg:px-14">
          {/* hero ------------------------------------------------------- */}
          <div className="max-w-[78ch]">
            <p className="eyebrow">Creative control room</p>
            <h1 className="mt-4 text-display-lg font-bold text-balance md:text-display-xl">
              Editorial weight, operational density.
            </h1>
            <p className="mt-5 max-w-prose text-subtitle text-ash-400">
              One near-black canvas. Structure from hairlines and type scale. Lime is spent on the single
              action that matters — nothing else competes with it.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.08em] text-ash-600">
              <span>Token-driven · Tailwind v4</span>
              <span className="text-line-strong">/</span>
              <span>2px radii</span>
              <span className="text-line-strong">/</span>
              <span>No card shadows</span>
              <span className="text-line-strong">/</span>
              <span className="text-lime-400">AA+ contrast</span>
            </div>
          </div>

          {/* type ------------------------------------------------------- */}
          <Section
            id="type"
            index="01"
            title="Typography"
            note="Display carries personality. Interface stays quiet. Mono is for facts, never for prose."
          >
            <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
              <div className="space-y-7">
                <div>
                  <p className="eyebrow mb-2">display-lg · bricolage 700</p>
                  <p className="text-display-lg font-bold">Publish something worth reading</p>
                </div>
                <div>
                  <p className="eyebrow mb-2">title · bricolage 600</p>
                  <p className="text-title font-semibold">Review queue</p>
                </div>
                <div>
                  <p className="eyebrow mb-2">title-sm · bricolage 600</p>
                  <p className="text-title-sm font-semibold">Two posts are waiting on your approval</p>
                </div>
                <div>
                  <p className="eyebrow mb-2">body · inter tight 400</p>
                  <p className="max-w-prose text-ash-400">
                    Generated content is never published on its own. You approve the exact text, pick a time,
                    and the scheduler takes it from there — with a retry budget and a duplicate guard.
                  </p>
                </div>
                <div>
                  <p className="eyebrow mb-2">editorial · instrument serif italic</p>
                  <p className="font-editorial text-title-sm italic text-ash-400">
                    “Write like the person behind the channel, not like a platform.”
                  </p>
                </div>
              </div>

              <div className="border-l border-line pl-6">
                <p className="eyebrow mb-3">Metadata · jetbrains mono</p>
                <dl className="space-y-3 font-mono text-[11px]">
                  {[
                    ["status", <StatusBadge key="b" status="APPROVED" />],
                    ["channel", "@launchnotes"],
                    ["strategy", "Launch Notes"],
                    ["scheduled", "2026-12-15 09:00"],
                    ["approved", "12m ago"],
                    ["chars", "412 / 1000"],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex items-baseline justify-between gap-4 border-b border-line/60 pb-2">
                      <dt className="text-ash-600">{k}</dt>
                      <dd className="text-ash-400">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 font-mono text-[10px] uppercase leading-relaxed tracking-[0.06em] text-ash-600">
                  Uppercase mono at 10px is the only
                  <br />
                  way we label things.
                </p>
              </div>
            </div>
          </Section>

          {/* color ------------------------------------------------------ */}
          <Section
            id="color"
            index="02"
            title="Color"
            note="Surfaces step by 4–6 lightness points. Status colors appear as text + 12% tint, never as filled blocks."
          >
            <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-4">
              {swatches.map((s) => (
                <div key={s.name} className="bg-ink-900 p-4">
                  <div
                    className="mb-3 h-14 w-full rounded-xs border border-white/5"
                    style={{ backgroundColor: s.hex }}
                  />
                  <p className="font-mono text-[11px] text-bone">{s.name}</p>
                  <p className="font-mono text-[10px] text-ash-600">{s.hex}</p>
                  <p className="mt-1.5 text-body-sm text-ash-500">{s.role}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="eyebrow mr-1">Rule</span>
              <span className="border border-line bg-ink-850 px-3 py-1.5 text-body-sm text-ash-400">
                One lime element per view
              </span>
              <span className="border border-line bg-ink-850 px-3 py-1.5 text-body-sm text-ash-400">
                Status = dot + word, never color alone
              </span>
              <span className="border border-line bg-ink-850 px-3 py-1.5 text-body-sm text-ash-400">
                Warm grey, never pure #999
              </span>
            </div>
          </Section>

          {/* controls --------------------------------------------------- */}
          <Section
            id="controls"
            index="03"
            title="Controls"
            note="34px tall, 2px radius, 1px border. Focus is lime. Loading never changes the button's width."
          >
            <div className="grid gap-10 lg:grid-cols-2">
              <div className="space-y-6">
                <div>
                  <p className="eyebrow mb-3">Buttons</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary">Approve &amp; schedule</Button>
                    <Button variant="secondary">Edit content</Button>
                    <Button variant="ghost">Preview</Button>
                    <Button variant="danger">Reject</Button>
                    <Button variant="link">Copy post</Button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <Button variant="primary" size="sm">
                      Generate
                    </Button>
                    <Button variant="secondary" size="sm">
                      Duplicate
                    </Button>
                    <Button variant="secondary" loading>
                      Approve
                    </Button>
                    <Button variant="secondary" disabled>
                      Publish
                    </Button>
                  </div>
                </div>

                <div>
                  <p className="eyebrow mb-3">Statuses</p>
                  <div className="flex flex-wrap gap-2">
                    {POST_STATUSES.map((s) => (
                      <StatusBadge key={s} status={s} />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                <Field label="Strategy name" hint="24 / 60" required>
                  <Input defaultValue="Launch Notes" />
                </Field>
                <Field label="Channel handle to mention" hint="optional">
                  <Input placeholder="@handle" />
                </Field>
                <Field label="Generation frequency">
                  <Select defaultValue="DAILY">
                    <option value="MANUAL">Manual only</option>
                    <option value="DAILY">Daily</option>
                    <option value="EVERY_6H">Every 6 hours</option>
                    <option value="WEEKLY">Weekly</option>
                  </Select>
                </Field>
                <Field label="Content instructions" error="Instructions must be at least 40 characters">
                  <Textarea rows={4} placeholder="Write in first person, short lines, one question at the end…" />
                </Field>
              </div>
            </div>
          </Section>

          {/* composition ------------------------------------------------ */}
          <Section
            id="composition"
            index="04"
            title="Composition"
            note="The review screen: content left, live channel preview right, hairline between. Independent scroll."
          >
            <div className="overflow-hidden rounded-md border border-line bg-ink-900">
              {/* toolbar */}
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ash-600">Post</span>
                <span className="text-ash-600">/</span>
                <span className="text-body-sm">Breaking the barrier: what launch week taught us</span>
                <div className="ml-auto flex items-center gap-2">
                  <StatusBadge status="PENDING_REVIEW" />
                  <Button variant="ghost" size="icon-sm" aria-label="More">
                    ···
                  </Button>
                </div>
              </div>

              <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
                {/* editor pane */}
                <div className="border-line p-5 lg:border-r">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                    <span>
                      channel <span className="text-ash-400">@launchnotes</span>
                    </span>
                    <span>
                      strategy <span className="text-ash-400">Launch Notes</span>
                    </span>
                    <span>
                      chars <span className="text-ash-400">412 / 1000</span>
                    </span>
                  </div>

                  <div className="mt-5">
                    <label className="mb-1.5 block text-xs text-ash-400" htmlFor="content">
                      Content
                    </label>
                    <Textarea
                      id="content"
                      rows={7}
                      defaultValue={
                        "We shipped a new launch flow this week. Three things surprised us: the countdown drove more return visits than the email, the demo video outperformed every screenshot, and people actually read the changelog.\n\nWhat would you want to see next?"
                      }
                    />
                    <p className="mt-2 font-mono text-[10px] text-ash-600">
                      #launch #buildinpublic #shipping
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                    <Button variant="primary" size="sm">
                      Approve
                    </Button>
                    <Button variant="secondary" size="sm">
                      Reject
                    </Button>
                    <Button variant="ghost" size="sm">
                      Regenerate
                    </Button>
                    <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                      saved 12s ago
                    </span>
                  </div>

                  <ErrorNote
                    className="mt-5"
                    title="Gemini returned a safety block"
                    detail="The instruction “mention the leaked launch date” was refused. Remove it and regenerate."
                    action={
                      <Button variant="link" size="sm">
                        Edit instructions
                      </Button>
                    }
                  />
                </div>

                {/* preview pane */}
                <div className="bg-ink-950 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="eyebrow">Channel preview</p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                      live
                    </p>
                  </div>
                  <div className="rounded-sm border border-line bg-ink-850 p-4">
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-8 place-items-center rounded-full bg-lime-950 font-mono text-[10px] text-lime-400 ring-1 ring-lime-400/30">
                        LN
                      </span>
                      <div>
                        <p className="text-body-sm text-bone">Launch Notes</p>
                        <p className="font-mono text-[10px] text-ash-600">@launchnotes · 2 hours ago</p>
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-line text-body-sm leading-relaxed text-bone/90">
                      We shipped a new launch flow this week. Three things surprised us: the countdown drove
                      more return visits than the email, the demo video outperformed every screenshot, and
                      people actually read the changelog.{"\n\n"}What would you want to see next?
                    </p>
                    <p className="mt-3 text-body-sm text-[#6aa9d8]">#launch #buildinpublic #shipping</p>
                    <div className="mt-4 flex items-center gap-4 border-t border-line pt-3 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
                      <span>like</span>
                      <span>reply</span>
                      <span className="ml-auto">preview only</span>
                    </div>
                  </div>
                  <p className="mt-3 font-mono text-[10px] leading-relaxed text-ash-600">
                    Preview renders the exact stored text. Nothing here is publishable until approved.
                  </p>
                </div>
              </div>
            </div>
          </Section>

          {/* states ----------------------------------------------------- */}
          <Section
            id="states"
            index="05"
            title="States"
            note="Empty states state the next action. Errors are actionable, left-aligned, and never use illustration."
          >
            <div className="grid gap-10 lg:grid-cols-2">
              <EmptyState
                eyebrow="Review queue"
                title="Nothing to review yet"
                description="Run the generator or activate a strategy. Posts land here for approval before anything is published."
                action={
                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary">Generate a post</Button>
                    <Button variant="secondary">Create a strategy</Button>
                  </div>
                }
              />
              <EmptyState
                eyebrow="Channels"
                title="Connect the channel you post from"
                description="Authorization is read-only until publishing access is granted. Tokens are encrypted and never leave the server."
                action={<Button variant="primary">Connect channel</Button>}
              />
            </div>
          </Section>

          <footer className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-6 font-mono text-[10px] uppercase tracking-[0.08em] text-ash-600">
            <span>Karis design reference</span>
            <span className="text-line-strong">/</span>
            <span>See docs/DESIGN-SYSTEM.md</span>
            <span className="ml-auto text-ash-500">Next: auth + schema</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
