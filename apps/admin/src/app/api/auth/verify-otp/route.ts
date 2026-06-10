import { NextRequest, NextResponse } from "next/server";
import type { AuthTokenResponse } from "@findit-mm/types";
import { callBackend } from "@/lib/api-server";
import { setAuthCookies } from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result = await callBackend<AuthTokenResponse>("/auth/verify-otp", { method: "POST", body });
  if (!result.ok || !result.data) {
    return NextResponse.json(result.error, { status: result.status });
  }
  if (result.data.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "FORBIDDEN", message: "This dashboard is for admins only", statusCode: 403 },
      { status: 403 },
    );
  }
  const response = NextResponse.json({ user: result.data.user });
  setAuthCookies(response, {
    accessToken: result.data.accessToken,
    refreshToken: result.data.refreshToken,
  });
  return response;
}
