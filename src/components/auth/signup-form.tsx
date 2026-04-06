"use client";

import { useActionState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { signupSchema } from "@/lib/validation/auth";
type SignupFormProps = {
  action: (
    prevState: { error?: string | null },
    formData: FormData
  ) => Promise<{ error?: string | null }>;
};

const initialState = { error: null as string | null };

export default function SignupForm({ action }: SignupFormProps) {
  const [state, formAction] = useActionState(action, initialState);

  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    }
  }, [state.error]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget);
    const parsed = signupSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      event.preventDefault();
      toast.error("Please enter valid sign up details.");
    }
  };

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-zinc-700">Name</label>
        <input
          name="name"
          type="text"
          autoComplete="name"
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none ring-2 ring-transparent focus:ring-black/10"
          required
        />
      </div>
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
          autoComplete="new-password"
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none ring-2 ring-transparent focus:ring-black/10"
          required
        />
      </div>
      <button
        type="submit"
        className="h-11 rounded-lg bg-black text-sm font-semibold text-white transition hover:bg-zinc-900"
      >
        Create Account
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
