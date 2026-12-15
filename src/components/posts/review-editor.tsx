"use client";

import { useActionState, useState } from "react";
import { saveContentAction, scheduleAction } from "@/server/actions/review";
import { idleState } from "@/server/form-state";
import { Alert, SubmitButton } from "@/components/ui/form";
import { Field, Input, Textarea } from "@/components/ui/input";

export function ReviewEditor({
  postId,
  initialContent,
  maxChars,
  locked,
  scheduledAt,
  timezone,
}: {
  postId: string;
  initialContent: string;
  maxChars: number;
  locked: boolean;
  scheduledAt: string | null;
  timezone: string;
}) {
  const [content, setContent] = useState(initialContent);
  const [saveState, saveAction] = useActionState(saveContentAction, idleState);
  const [scheduleState, scheduleFormAction] = useActionState(scheduleAction, idleState);
  const dirty = content.trim() !== initialContent.trim();

  return (
    <div className="space-y-5">
      <form action={saveAction} className="space-y-3">
        <input type="hidden" name="postId" value={postId} />
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="content" className="text-xs text-ash-400">
            Content
          </label>
          <span
            className={`font-mono text-[10px] uppercase tracking-[0.06em] ${
              content.length > maxChars ? "text-clay-400" : "text-ash-600"
            }`}
          >
            {content.length} / {maxChars}
          </span>
        </div>
        <Textarea
          id="content"
          name="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={10}
          readOnly={locked}
          className="min-h-[220px] leading-relaxed"
          aria-invalid={content.length > maxChars}
        />
        {saveState.message && (
          <Alert tone={saveState.ok ? "success" : "error"}>{saveState.message}</Alert>
        )}
        {!locked && /@[A-Za-z0-9._-]{2,64}/.test(content) && (
          <p className="font-mono text-[10px] leading-relaxed uppercase tracking-[0.06em] text-ash-600">
            youtube won&apos;t link pasted @handles — use the tag checklist beside this post instead
          </p>
        )}
        {!locked && (
          <div className="flex flex-wrap items-center gap-2">
            <SubmitButton variant="secondary" pendingLabel="Saving" disabled={!dirty}>
              Save changes
            </SubmitButton>
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
              saving revokes approval
            </span>
          </div>
        )}
        {locked && (
          <Alert tone="info">This post is locked. Published content is immutable here.</Alert>
        )}
      </form>

      {!locked && (
        <form
          action={scheduleFormAction}
          className="space-y-3 border-t border-line pt-4"
        >
          <input type="hidden" name="postId" value={postId} />
          <Field
            label="Publish at"
            hint={`${timezone} · 24h`}
            htmlFor="scheduledAt"
          >
            <Input
              id="scheduledAt"
              name="scheduledAt"
              type="datetime-local"
              defaultValue={scheduledAt ?? ""}
              required
            />
          </Field>
          {scheduleState.message && (
            <Alert tone={scheduleState.ok ? "success" : "error"}>{scheduleState.message}</Alert>
          )}
          <SubmitButton variant="secondary" pendingLabel="Scheduling">
            Schedule
          </SubmitButton>
          <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
            scheduling requires an approved post
          </p>
        </form>
      )}
    </div>
  );
}
