import Link from "next/link";
import { redirectIfSignedIn } from "@/lib/auth/require-user";
import { ResetPasswordForm } from "@/components/auth/password-forms";
import { Alert } from "@/components/ui/form";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  await redirectIfSignedIn();
  const { token } = await searchParams;

  if (!token) {
    return (
      <div>
        <p className="eyebrow">Account recovery</p>
        <h1 className="mt-3 text-title font-semibold">Link missing</h1>
        <Alert className="mt-6">
          Open the reset link from your email, or{" "}
          <Link href="/forgot-password" className="underline underline-offset-4">
            request a new one
          </Link>
          .
        </Alert>
      </div>
    );
  }

  return (
    <div>
      <p className="eyebrow">Account recovery</p>
      <h1 className="mt-3 text-title font-semibold">Choose a new password</h1>
      <p className="mt-2 mb-8 text-body-sm text-ash-400">
        Setting a new password signs out every other session.
      </p>
      <ResetPasswordForm token={token} />
    </div>
  );
}
