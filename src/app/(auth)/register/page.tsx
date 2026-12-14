import Link from "next/link";
import { redirectIfSignedIn } from "@/lib/auth/require-user";
import { getInvitationByToken, invitationState } from "@/services/invitations";
import { RegisterForm } from "@/components/auth/register-form";
import { Alert } from "@/components/ui/form";

export const metadata = { title: "Accept invitation" };

const copy: Record<string, string> = {
  UNKNOWN: "This invitation link is not valid. Ask for a new one.",
  EXPIRED: "This invitation has expired. Ask for a new one.",
  REDEEMED: "This invitation has already been used. Sign in instead.",
  REVOKED: "This invitation was revoked.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  await redirectIfSignedIn();
  const { token } = await searchParams;
  const invitation = token ? await getInvitationByToken(token) : null;
  const state = invitationState(invitation);

  if (!token || state !== "VALID") {
    return (
      <div>
        <p className="eyebrow">Invitation</p>
        <h1 className="mt-3 text-title font-semibold">That link won&apos;t work</h1>
        <p className="mt-2 mb-6 text-body-sm text-ash-400">
          {copy[state] ?? "This invitation link is not valid."}
        </p>
        <Alert tone="info">
          Already have an account?{" "}
          <Link href="/login" className="text-bone underline underline-offset-4">
            Sign in
          </Link>
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">Invitation accepted</p>
      <h1 className="mt-3 text-title font-semibold">Create your account</h1>
      <p className="mt-2 mb-8 text-body-sm text-ash-400">
        You were invited as <span className="text-bone">{invitation?.email}</span>. This address is fixed to the
        invitation.
      </p>
      <RegisterForm token={token} />
    </div>
  );
}
