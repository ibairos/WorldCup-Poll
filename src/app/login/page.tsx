import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>
            Sign in to manage your World Cup polls.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm action={loginAction} oauthError={searchParams?.error} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Need an account?{" "}
            <Link className="font-medium text-foreground hover:underline" href="/signup">
              Sign up
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
