import type { NextAuthConfig } from "next-auth";


export const authConfig = {
  providers: [],
  pages: {
    signIn: "/login",
  },
  basePath: "/api/auth",
} satisfies NextAuthConfig;
