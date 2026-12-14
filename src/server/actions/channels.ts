"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/require-user";
import { fieldFor, messageFor } from "@/lib/errors";
import { manualChannelSchema } from "@/lib/validation/schemas";
import { createManualChannel } from "@/services/channels";
import type { FormState } from "@/server/form-state";

export async function addManualChannelAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const values = {
    channelName: String(formData.get("channelName") ?? ""),
    handle: String(formData.get("handle") ?? ""),
  };

  const parsed = manualChannelSchema.safeParse(values);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue?.message ?? "Check the channel details.",
      field: issue?.path.join("."),
      values,
    };
  }

  try {
    await createManualChannel(user.id, parsed.data);
  } catch (error) {
    return { ok: false, message: messageFor(error), field: fieldFor(error), values };
  }

  revalidatePath("/channels");
  revalidatePath("/overview");
  revalidatePath("/strategies");
  return {
    ok: true,
    message: `${parsed.data.channelName} added. Publishing for this channel is manual.`,
  };
}
