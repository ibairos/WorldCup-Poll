"use client";

import { useActionState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { loginSchema } from "@/lib/validation/auth";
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
        <label className="text-sm font-medium text-zinc-700">Email</label>
        <input
          name="email"
          type="email"
          autoComplete="email"
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none ring-2 ring-transparent focus:ring-black/10"
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-zinc-700">Password</label>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none ring-2 ring-transparent focus:ring-black/10"
          required
        />
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-500">Forgot Password</span>
        <span className="text-xs text-zinc-400">Coming soon</span>
      </div>
      <button
        type="submit"
        className="h-11 rounded-lg bg-black text-sm font-semibold text-white transition hover:bg-zinc-900"
      >
        Sign In
      </button>
      <button
        type="button"
        onClick={() => signIn("google", { redirectTo: "/poll" })}
        className="flex h-11 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50"
      >
        Continue with Google
      </button>
    </form>
  );
}
