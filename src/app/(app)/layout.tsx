import { requireUser } from "@/lib/auth/require-user";
import { Shell } from "@/components/shell/shell";
import { listChannels } from "@/services/channels";
import { unreadNotificationCount } from "@/services/notifications";
import { db } from "@/lib/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  const [channels, unread, pendingReview] = await Promise.all([
    listChannels(user.id),
    unreadNotificationCount(user.id),
    db.post.count({ where: { userId: user.id, status: "PENDING_REVIEW" } }),
  ]);

  const primary =
    channels.find((c) => c.status === "CONNECTED") ??
    channels.find((c) => c.status === "MANUAL") ??
    channels[0] ??
    null;

  return (
    <Shell
      username={user.username}
      role={user.role}
      unread={unread}
      pendingReview={pendingReview}
      channel={primary ? { name: primary.channelName, handle: primary.channelHandle } : null}
    >
      {children}
    </Shell>
  );
}
