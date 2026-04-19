import { NextRequest, NextResponse } from "next/server";
import { callBackend } from "@/lib/api-server";
import { setAuthCookies } from "@/lib/auth-cookies";

interface BackendAuthResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: "USER" | "ADMIN";
    emailVerified: boolean;
    profilePictureUrl: string | null;
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result = await callBackend<BackendAuthResult>("/auth/verify-otp", { method: "POST", body });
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
