"use client";

import { useActionState } from "react";
import { idleState, type FormState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";

type Channel = { id: string; channelName: string; channelHandle: string | null; status: string };

export type StrategyDefaults = {
  id?: string;
  name?: string;
  description?: string | null;
  instructions?: string;
  tone?: string;
  categories?: string[];
  hashtags?: string[];
  mentions?: string[];
  channelId?: string;
  generationFrequency?: string;
  postsPerRun?: number;
  isActive?: boolean;
};

const TONES = [
  ["CASUAL", "Casual"],
  ["PROFESSIONAL", "Professional"],
  ["PLAYFUL", "Playful"],
  ["INSPIRATIONAL", "Inspirational"],
  ["TECHNICAL", "Technical"],
  ["PROVOCATIVE", "Provocative"],
  ["EDUCATING", "Educating"],
] as const;

const FREQUENCIES = [
  ["MANUAL", "Manual only"],
  ["EVERY_6H", "Every 6 hours"],
  ["DAILY", "Daily"],
  ["WEEKLY", "Weekly"],
] as const;

export function StrategyForm({
  action,
  channels,
  defaults = {},
  submitLabel = "Save strategy",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  channels: Channel[];
  defaults?: StrategyDefaults;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, idleState);

  return (
    <form action={formAction} className="space-y-10">
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      {defaults.id && <input type="hidden" name="strategyId" value={defaults.id} />}

      <section className="grid gap-6 border-t border-line pt-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Field label="Strategy name" hint="3–60 chars" htmlFor="name" required>
            <Input id="name" name="name" defaultValue={defaults.name} required maxLength={60} placeholder="Launch Notes" />
          </Field>

          <Field label="Description" hint="optional" htmlFor="description">
            <Input
              id="description"
              name="description"
              defaultValue={defaults.description ?? ""}
              maxLength={280}
              placeholder="Weekly product notes for the build-in-public crowd"
            />
          </Field>

          <Field
            label="Content instructions"
            hint="authoritative prompt"
            htmlFor="instructions"
            required
          >
            <Textarea
              id="instructions"
              name="instructions"
              rows={9}
              required
              minLength={40}
              defaultValue={defaults.instructions}
              placeholder={
                "Write as the founder. Short lines. One concrete detail from the week, then a question to the audience.\nNever use corporate language. No links. No giveaways."
              }
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Tone" htmlFor="tone">
              <Select id="tone" name="tone" defaultValue={defaults.tone ?? "CASUAL"}>
                {TONES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Channel" htmlFor="channelId" required>
              <Select id="channelId" name="channelId" defaultValue={defaults.channelId ?? channels[0]?.id ?? ""} required>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.channelHandle ?? c.channelName}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Categories / topics" hint="comma separated, max 6" htmlFor="categories">
            <Input
              id="categories"
              name="categories"
              defaultValue={(defaults.categories ?? []).join(", ")}
              placeholder="product, engineering, behind the scenes"
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Hashtags" hint="max 5, appended verbatim" htmlFor="hashtags">
              <Input
                id="hashtags"
                name="hashtags"
                defaultValue={(defaults.hashtags ?? []).join(", ")}
                placeholder="#buildinpublic, #shipping"
              />
            </Field>
            <Field label="Mention handles" hint="only these are ever @mentioned" htmlFor="mentions">
              <Input
                id="mentions"
                name="mentions"
                defaultValue={(defaults.mentions ?? []).join(", ")}
                placeholder="@teammate, @guest"
              />
            </Field>
          </div>
        </div>

        <aside className="space-y-5 border-line lg:border-l lg:pl-6">
          <Field label="Generation frequency" htmlFor="generationFrequency">
            <Select
              id="generationFrequency"
              name="generationFrequency"
              defaultValue={defaults.generationFrequency ?? "MANUAL"}
            >
              {FREQUENCIES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Posts per run" hint="1–3" htmlFor="postsPerRun">
            <Select id="postsPerRun" name="postsPerRun" defaultValue={String(defaults.postsPerRun ?? 1)}>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
            </Select>
          </Field>

          <label className="flex items-start gap-2.5 border border-line px-3 py-3">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={defaults.isActive ?? true}
              className="mt-0.5 size-3.5 accent-lime-400"
            />
            <span>
              <span className="block text-body-sm text-bone">Active</span>
              <span className="block text-body-sm text-ash-500">
                Inactive strategies never run on a schedule.
              </span>
            </span>
          </label>

          <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">
            Generated posts always land in the review queue. Nothing is published from here.
          </p>

          <SubmitButton className="w-full" pendingLabel="Saving">
            {submitLabel}
          </SubmitButton>
        </aside>
      </section>
    </form>
  );
}
