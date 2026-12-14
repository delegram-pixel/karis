import { Inngest } from "inngest";
import { env } from "@/lib/config";

export const inngest = new Inngest({
  id: "karis",
  eventKey: env.INNGEST_EVENT_KEY,
  signingKey: env.INNGEST_SIGNING_KEY,
  isDev: env.isDev,
});
