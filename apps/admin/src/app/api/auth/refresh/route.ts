import { NextResponse } from "next/server";
import type { AuthTokenResponse } from "@findit-mm/types";
import { callBackend } from "@/lib/api-server";
import { clearAuthCookies, getRefreshToken, setAuthCookies } from "@/lib/auth-cookies";

export async function POST() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "No refresh token", statusCode: 401 },
      { status: 401 },
    );
  }

  const result = await callBackend<AuthTokenResponse>("/auth/refresh", {
    method: "POST",
    body: { refreshToken },
  });

  if (!result.ok || !result.data) {
    const response = NextResponse.json(result.error, { status: result.status });
    clearAuthCookies(response);
    return response;
  }

  const response = NextResponse.json({ user: result.data.user });
  setAuthCookies(response, {
    accessToken: result.data.accessToken,
    refreshToken: result.data.refreshToken,
  });
  return response;
}
