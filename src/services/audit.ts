import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

type Entity = "post" | "strategy" | "channel" | "user" | "invitation";

export async function audit(input: {
  userId?: string | null;
  entity: Entity;
  entityId: string;
  action: string;
  fromStatus?: string;
  toStatus?: string;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    await db.auditLog.create({
      data: {
        userId: input.userId ?? null,
        entity: input.entity,
        entityId: input.entityId,
        action: input.action,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
        metadata: input.metadata,
      },
    });
  } catch (error) {
    // Audit must never break the operation it is recording.
    console.error("[audit] failed to write entry", input, error);
  }
}
