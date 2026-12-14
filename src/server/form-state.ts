export type FormState = {
  ok: boolean;
  message?: string;
  field?: string;
  /** values echoed back so the form can stay filled after a failed submit */
  values?: Record<string, string>;
  /** extra payload, e.g. a created id */
  meta?: Record<string, string>;
};

export const idleState: FormState = { ok: false };
