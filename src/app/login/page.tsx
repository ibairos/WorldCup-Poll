import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/login-form";
import { loginAction } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
  }>;
};

export default async function LoginPage(props: LoginPageProps) {
  const cookieStore = await cookies();
  const hasSessionCookie =
    cookieStore.has("next-auth.session-token") ||
    cookieStore.has("__Secure-next-auth.session-token");
  if (hasSessionCookie) {
    redirect("/poll");
  }
  const searchParams = await props.searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-8 space-y-2">
          <h1 className="text-2xl font-semibold text-zinc-900">Welcome back</h1>
          <p className="text-sm text-zinc-500">
            Sign in to manage your World Cup polls.
          </p>
        </div>
        <LoginForm action={loginAction} oauthError={searchParams?.error} />
        <p className="mt-6 text-center text-sm text-zinc-500">
          Need an account?{" "}
          <Link className="font-medium text-zinc-900" href="/signup">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
