import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE } from "./src/lib/auth-cookies";

const PUBLIC_PATHS = ["/login", "/healthz", "/_next", "/favicon.ico", "/api/auth/request-otp", "/api/auth/verify-otp"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
