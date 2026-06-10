import "server-only";

import type { ApiErrorResponse } from "@findit-mm/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: ApiErrorResponse;
}

export async function callBackend<T>(
  path: string,
  init: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    accessToken?: string | null;
  } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.accessToken) headers.Authorization = `Bearer ${init.accessToken}`;

  const res = await fetch(`${API_URL}/api${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });

  const raw = await res.text();
  const json = raw ? (JSON.parse(raw) as unknown) : null;

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: (json as ApiErrorResponse | null) ?? {
        error: "ERROR",
        message: "Unknown error",
        statusCode: res.status,
      },
    };
  }

  return { ok: true, status: res.status, data: json as T };
}
