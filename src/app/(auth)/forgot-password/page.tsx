import Link from "next/link";
import { redirectIfSignedIn } from "@/lib/auth/require-user";
import { ForgotPasswordForm } from "@/components/auth/password-forms";

export const metadata = { title: "Reset password" };

export default async function ForgotPasswordPage() {
  await redirectIfSignedIn();
  return (
    <div>
      <p className="eyebrow">Account recovery</p>
      <h1 className="mt-3 text-title font-semibold">Reset your password</h1>
      <p className="mt-2 mb-8 text-body-sm text-ash-400">
        We&apos;ll email a single-use link. It expires in one hour.
      </p>
      <ForgotPasswordForm />
      <p className="mt-8 text-body-sm text-ash-500">
        <Link href="/login" className="underline-offset-4 hover:text-bone hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
