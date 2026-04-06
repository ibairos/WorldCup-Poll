import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import SignupForm from "@/components/auth/signup-form";
import { signupAction } from "./actions";

export default async function SignupPage() {
  const cookieStore = await cookies();
  const hasSessionCookie =
    cookieStore.has("next-auth.session-token") ||
    cookieStore.has("__Secure-next-auth.session-token");
  if (hasSessionCookie) {
    redirect("/poll");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-8 space-y-2">
          <h1 className="text-2xl font-semibold text-zinc-900">
            Create your account
          </h1>
          <p className="text-sm text-zinc-500">
            Join World Cup polls in seconds.
          </p>
        </div>
        <SignupForm action={signupAction} />
        <p className="mt-6 text-center text-sm text-zinc-500">
          Already have an account?{" "}
          <Link className="font-medium text-zinc-900" href="/login">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
