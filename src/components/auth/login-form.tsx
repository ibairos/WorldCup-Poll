"use client";

import { useActionState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { loginSchema } from "@/lib/validation/auth";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";

type LoginFormProps = {
  action: (
    prevState: { error?: string | null },
    formData: FormData
  ) => Promise<{ error?: string | null }>;
  oauthError?: string | string[];
};

const initialState = { error: null as string | null };

export default function LoginForm({ action, oauthError }: LoginFormProps) {
  const [state, formAction] = useActionState(action, initialState);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  useEffect(() => {
    if (!oauthError) {
      return;
    }
    const error = Array.isArray(oauthError) ? oauthError[0] : oauthError;
    if (error === "google_not_verified") {
      toast.error("Google account email is not verified.");
      return;
    }
    if (error === "CredentialsSignin") {
      toast.error("Invalid credentials.");
      return;
    }
    if (error === "OAuthAccountNotLinked") {
      toast.error("Use the same sign-in method you used originally.");
      return;
    }
    toast.error("Authentication failed. Please try again.");
  }, [oauthError]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      event.preventDefault();
      toast.error("Please enter a valid email and password.");
    }
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className="h-11"
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          className="h-11"
          required
        />
      </div>
      <Button type="submit" size="lg" className="h-11 w-full">
        Sign In
      </Button>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-11 w-full"
        onClick={() => signIn("google", { redirectTo: "/poll" })}
      >
        Continue with Google
      </Button>
    </form>
  );
}
