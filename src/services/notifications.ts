import "server-only";
import { db } from "@/lib/db";
import { absoluteUrl } from "@/lib/config";
import { sendMail } from "@/lib/email/send";
import type { NotificationKind } from "@/generated/prisma/enums";

const prefKey: Partial<Record<NotificationKind, "emailOnPostReady" | "emailOnPublish" | "emailOnFailure">> = {
  POST_READY: "emailOnPostReady",
  PUBLISHED: "emailOnPublish",
  PUBLISH_FAILED: "emailOnFailure",
  NEEDS_RECONNECT: "emailOnFailure",
};

export async function notify(input: {
  userId: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  href?: string;
  email?: boolean;
}) {
  await db.notification.create({
    data: {
      userId: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      href: input.href,
    },
  });

  const key = prefKey[input.kind];
  if (!input.email || !key) return;

  try {
    const user = await db.user.findUnique({
      where: { id: input.userId },
      select: {
        email: true,
        emailOnPostReady: true,
        emailOnPublish: true,
        emailOnFailure: true,
      },
    });
    const wanted =
      (key === "emailOnPostReady" && user?.emailOnPostReady) ||
      (key === "emailOnPublish" && user?.emailOnPublish) ||
      (key === "emailOnFailure" && user?.emailOnFailure);
    if (!user || !wanted) return;
    await sendMail({
      to: user.email,
      subject: input.title,
      text: [input.body, input.href ? absoluteUrl(input.href) : ""].filter(Boolean).join("\n\n"),
    });
  } catch (error) {
    console.error("[notify] email failed", error);
  }
}

export function listNotifications(userId: string, take = 20) {
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
  });
}

export function unreadNotificationCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null } });
}

export async function markAllNotificationsRead(userId: string) {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
