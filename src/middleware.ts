import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Paths that are only for non-authenticated users
  // Note: pathname includes the basePath in middleware when deployed
  if (pathname.includes("/login") || pathname.includes("/signup")) {
    // Prevent browser caching of login/signup pages so "Back" button forces a reload/check
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/poll/:path*", "/login", "/signup"],
};
