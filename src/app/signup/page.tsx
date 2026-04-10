import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import SignupForm from "@/components/auth/signup-form";
import { signupAction } from "./actions";
import { auth } from "@/auth";

export default async function SignupPage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/poll");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Create your account</CardTitle>
          <CardDescription>
            Join World Cup polls in seconds.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignupForm action={signupAction} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link className="font-medium text-foreground hover:underline" href="/login">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
