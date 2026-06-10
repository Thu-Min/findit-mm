import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from "./src/lib/auth-cookies";

// Same env var the proxy (src/lib/api-server.ts) uses.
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

  const refreshed = await attemptRefresh(refreshToken);
  if (!refreshed) {
    const response = redirectToLogin(req);
    clearAuthCookies(response);
    return response;
  }

  // Rewrite the request cookie header so server-side code in this same pass
  // (proxy route, server components) sees the fresh tokens immediately.
  req.cookies.set(ACCESS_COOKIE, refreshed.accessToken);
  req.cookies.set(REFRESH_COOKIE, refreshed.refreshToken);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("cookie", req.cookies.toString());

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  setAuthCookies(response, refreshed);
  return response;
}

function redirectToLogin(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(url);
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

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
