import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from "./src/lib/auth-cookies";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

const PUBLIC_PATHS = ["/login", "/healthz", "/_next", "/favicon.ico", "/api/auth"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const accessToken = req.cookies.get(ACCESS_COOKIE)?.value;
  if (accessToken) {
    return NextResponse.next();
  }

  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    return redirectToLogin(req);
  }

  const tokens = await attemptRefresh(refreshToken);
  if (!tokens) {
    const response = redirectToLogin(req);
    clearAuthCookies(response);
    return response;
  }

  // Forward the rotated tokens to the handler serving *this* request, then
  // persist them on the browser via Set-Cookie.
  const headers = new Headers(req.headers);
  headers.set("cookie", buildCookieHeader(req, tokens));
  const response = NextResponse.next({ request: { headers } });
  setAuthCookies(response, tokens);
  return response;
}

async function attemptRefresh(
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string } | null> {
  try {
    const res = await fetch(`${API_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { accessToken?: string; refreshToken?: string };
    if (!data.accessToken || !data.refreshToken) return null;
    return { accessToken: data.accessToken, refreshToken: data.refreshToken };
  } catch {
    return null;
  }
}

function buildCookieHeader(
  req: NextRequest,
  tokens: { accessToken: string; refreshToken: string },
): string {
  const pairs = req.cookies
    .getAll()
    .filter((c) => c.name !== ACCESS_COOKIE && c.name !== REFRESH_COOKIE)
    .map((c) => `${c.name}=${c.value}`);
  pairs.push(`${ACCESS_COOKIE}=${tokens.accessToken}`);
  pairs.push(`${REFRESH_COOKIE}=${tokens.refreshToken}`);
  return pairs.join("; ");
}

function redirectToLogin(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  if (req.method === "GET") {
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  // Never replay a non-GET method at /login.
  return NextResponse.redirect(url, 303);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
