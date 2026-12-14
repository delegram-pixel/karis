import { requireUser } from "@/lib/auth/require-user";
import { db } from "@/lib/db";
import { PageHeader, Panel, Meta } from "@/components/ui/page";
import { ProfileForm, PasswordForm, DeleteAccountForm } from "@/components/settings/settings-forms";
import { fullDate } from "@/lib/format";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const account = await db.user.findUnique({
    where: { id: user.id },
    select: {
      email: true,
      username: true,
      timezone: true,
      emailVerified: true,
      emailOnPostReady: true,
      emailOnPublish: true,
      emailOnFailure: true,
      role: true,
      dailyGenerationLimit: true,
      createdAt: true,
    },
  });
  if (!account) return null;

  return (
    <div className="mx-auto max-w-[920px] space-y-10">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Profile, delivery preferences and security. Nothing here changes what gets published."
        meta={
          <>
            <Meta label="email" value={account.email} />
            <Meta label="verified" value={account.emailVerified ? fullDate(account.emailVerified, account.timezone) : "no"} />
            <Meta label="role" value={account.role.toLowerCase()} />
            <Meta label="joined" value={fullDate(account.createdAt, account.timezone)} />
            <Meta label="daily limit" value={account.dailyGenerationLimit} />
          </>
        }
      />

      <Panel title="Profile">
        <div className="border-t border-line pt-6">
          <ProfileForm
            username={account.username}
            timezone={account.timezone}
            emailOnPostReady={account.emailOnPostReady}
            emailOnPublish={account.emailOnPublish}
            emailOnFailure={account.emailOnFailure}
          />
        </div>
      </Panel>

      <Panel title="Password">
        <div className="border-t border-line pt-6">
          <PasswordForm />
        </div>
      </Panel>

      <Panel title="Danger zone">
        <div className="border-t border-line pt-6">
          <DeleteAccountForm />
        </div>
      </Panel>
    </div>
  );
}
