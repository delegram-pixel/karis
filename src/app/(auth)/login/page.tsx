import Link from "next/link";
import { redirectIfSignedIn } from "@/lib/auth/require-user";
import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/form";

export const metadata = { title: "Sign in" };

const notices: Record<string, string> = {
  verified: "Email confirmed. Sign in to continue.",
  reset: "Password updated. Sign in with your new password.",
  password: "Password changed. Sign in again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; verified?: string; reset?: string; password?: string }>;
}) {
  await redirectIfSignedIn();
  const params = await searchParams;

  return (
    <div>
      <p className="eyebrow">Account</p>
      <h1 className="mt-3 text-title font-semibold">Sign in</h1>
      <p className="mt-2 mb-8 text-body-sm text-ash-400">
        Karis is invite-only. Use the address your invitation was sent to.
      </p>

      {params.error && <Alert className="mb-4">That sign-in attempt failed. Try again.</Alert>}
      {params.verified && <Alert tone="success" className="mb-4">{notices.verified}</Alert>}
      {params.reset && <Alert tone="success" className="mb-4">{notices.reset}</Alert>}
      {params.password && <Alert tone="info" className="mb-4">{notices.password}</Alert>}

      <LoginForm />

      <div className="mt-6 flex items-center justify-between text-body-sm">
        <Link href="/forgot-password" className="text-ash-400 underline-offset-4 hover:text-bone hover:underline">
          Forgot password
        </Link>
        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ash-600">invite only</span>
      </div>

      <p className="mt-10 border-t border-line pt-5 text-body-sm text-ash-500">
        Need access? Ask an existing member to invite your email address.
      </p>
    </div>
  );
}
