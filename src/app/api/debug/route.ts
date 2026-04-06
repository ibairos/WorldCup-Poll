import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { authConfig } from "@/auth.config";

export async function GET(req: NextRequest) {
  const session = await auth();
  const cookies = req.cookies.getAll().map((cookie) => cookie.name);
  const headers = {
    host: req.headers.get("host"),
    "x-forwarded-host": req.headers.get("x-forwarded-host"),
    "x-forwarded-proto": req.headers.get("x-forwarded-proto"),
    "x-forwarded-port": req.headers.get("x-forwarded-port"),
    referer: req.headers.get("referer"),
    origin: req.headers.get("origin"),
    "user-agent": req.headers.get("user-agent"),
  };
  return NextResponse.json({
    url: req.url,
    nextUrl: req.nextUrl.href,
    pathname: req.nextUrl.pathname,
    basePath: req.nextUrl.basePath,
    authBasePath: authConfig.basePath,
    session: session?.user
      ? { email: session.user.email, name: session.user.name }
      : null,
    cookies,
    headers,
  });
}
