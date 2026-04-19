import { NextResponse } from "next/server";
import { callBackend } from "@/lib/api-server";
import { clearAuthCookies, getRefreshToken } from "@/lib/auth-cookies";

export async function POST() {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    await callBackend("/auth/logout", { method: "POST", body: { refreshToken } });
  }
  const response = NextResponse.json({ ok: true });
  clearAuthCookies(response);
  return response;
}
