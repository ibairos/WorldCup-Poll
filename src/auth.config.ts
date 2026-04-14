import type { NextAuthConfig } from "next-auth";


export const authConfig = {
  providers: [],
  pages: {
    // No locale prefix needed here — the next-intl middleware catch-all
    // matcher handles adding the locale prefix (e.g. /login → /es/login)
    // when NextAuth triggers a redirect to the sign-in page.
    signIn: "/login",
  },
  basePath: "/api/auth",
} satisfies NextAuthConfig;
