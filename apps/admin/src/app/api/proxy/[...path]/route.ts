import { NextRequest, NextResponse } from "next/server";
import { callBackend } from "@/lib/api-server";
import { clearAuthCookies, getAccessToken, getRefreshToken, setAuthCookies } from "@/lib/auth-cookies";

type Method = "GET" | "POST" | "PATCH" | "DELETE";

async function handle(req: NextRequest, method: Method, path: string[]) {
  const url = "/" + path.join("/") + (req.nextUrl.search ?? "");
  const body = method === "GET" || method === "DELETE" ? undefined : await readJson(req);
  let accessToken = await getAccessToken();

  let result = await callBackend(url, { method, body, accessToken });

  if (result.status === 401) {
    const refreshed = await attemptRefresh();
    if (refreshed) {
      accessToken = refreshed.accessToken;
      result = await callBackend(url, { method, body, accessToken });
      const response = toResponse(result);
      setAuthCookies(response, refreshed);
      return response;
    }
    const response = toResponse(result);
    clearAuthCookies(response);
    return response;
  }

  return toResponse(result);
}

async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

function toResponse<T>(result: { ok: boolean; status: number; data?: T; error?: unknown }): NextResponse {
  if (!result.ok) {
    return NextResponse.json(result.error, { status: result.status });
  }
  return NextResponse.json(result.data ?? null, { status: result.status });
}

async function attemptRefresh(): Promise<{ accessToken: string; refreshToken: string } | null> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return null;
  const result = await callBackend<{ accessToken: string; refreshToken: string }>(
    "/auth/refresh",
    { method: "POST", body: { refreshToken } },
  );
  if (!result.ok || !result.data) return null;
  return { accessToken: result.data.accessToken, refreshToken: result.data.refreshToken };
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return handle(req, "GET", path);
}
export async function POST(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return handle(req, "POST", path);
}
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return handle(req, "PATCH", path);
}
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return handle(req, "DELETE", path);
}
