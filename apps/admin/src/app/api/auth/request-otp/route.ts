import { NextRequest, NextResponse } from "next/server";
import type { RequestOtpResponse } from "@findit-mm/types";
import { callBackend } from "@/lib/api-server";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const result = await callBackend<RequestOtpResponse>("/auth/request-otp", {
    method: "POST",
    body,
  });
  if (!result.ok) {
    return NextResponse.json(result.error, { status: result.status });
  }
  return NextResponse.json(result.data);
}
