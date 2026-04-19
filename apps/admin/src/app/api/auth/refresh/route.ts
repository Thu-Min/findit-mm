import { NextResponse } from "next/server";
import { callBackend } from "@/lib/api-server";
import { clearAuthCookies, getRefreshToken, setAuthCookies } from "@/lib/auth-cookies";

interface RefreshResult {
  accessToken: string;
  refreshToken: string;
  user: unknown;
}

export async function POST() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return NextResponse.json(
      { error: "UNAUTHORIZED", message: "No refresh token", statusCode: 401 },
      { status: 401 },
    );
  }

  const result = await callBackend<RefreshResult>("/auth/refresh", {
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
