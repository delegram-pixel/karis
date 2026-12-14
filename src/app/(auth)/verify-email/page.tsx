import Link from "next/link";
import { getSessionUser } from "@/lib/auth/require-user";
import { VerifyEmailForm, ResendForm } from "@/components/auth/verify-email-forms";
import { Alert } from "@/components/ui/form";

export const metadata = { title: "Confirm your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; sent?: string }>;
}) {
  const { token, sent } = await searchParams;
  const user = await getSessionUser();

  if (token) {
    return (
      <div>
        <p className="eyebrow">One step</p>
        <h1 className="mt-3 text-title font-semibold">Confirm your email</h1>
        <p className="mt-2 mb-8 text-body-sm text-ash-400">
          Confirming activates your account. The link is single-use and expires 24 hours after it was sent.
        </p>
        <VerifyEmailForm token={token} />
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">Almost there</p>
      <h1 className="mt-3 text-title font-semibold">Check your inbox</h1>
      <p className="mt-2 mb-6 text-body-sm text-ash-400">
        {sent
          ? "We sent a confirmation link to your address. Open it to activate the account."
          : "Your email isn't confirmed yet. Confirm it to unlock the workspace."}
      </p>

      {user?.emailVerified ? (
        <Alert tone="success">
          Already confirmed.{" "}
          <Link href="/overview" className="underline underline-offset-4">
            Continue to Karis
          </Link>
        </Alert>
      ) : (
        <>
          <p className="mb-4 border-l border-line pl-3 font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">
            No email? In development the link is printed in the server log and .dev-mail.log.
          </p>
          <ResendForm />
        </>
      )}

      <p className="mt-8 text-body-sm text-ash-500">
        <Link href="/login" className="underline-offset-4 hover:text-bone hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
