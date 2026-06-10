import type { ApiErrorResponse, AuthTokenResponse } from "@findit-mm/types";
import { env } from "./env";
import { tokenStorage } from "./storage";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  auth?: boolean;
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

let refreshInFlight: Promise<string | null> | null = null;

async function runRefresh(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const { refreshToken } = await tokenStorage.get();
      if (!refreshToken) return null;
      const res = await fetch(`${env.apiUrl}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as AuthTokenResponse;
      await tokenStorage.set(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(`${env.apiUrl}/api${path.startsWith("/") ? path : `/${path}`}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function execute(url: string, init: RequestInit, auth: boolean): Promise<Response> {
  const headers = new Headers(init.headers ?? {});
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const { accessToken } = await tokenStorage.get();
    if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return fetch(url, { ...init, headers });
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  const url = buildUrl(path, options.query);
  const init: RequestInit = {
    method: options.method ?? "GET",
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  };

  let res = await execute(url, init, auth);

  if (res.status === 401 && auth) {
    const newToken = await runRefresh();
    if (newToken) {
      res = await execute(url, init, true);
    }
    if (res.status === 401) {
      await tokenStorage.clear();
      onUnauthorized?.();
    }
  }

  const text = await res.text();
  const json = text ? safeJson(text) : null;

  if (!res.ok) {
    const errorBody = json as Partial<ApiErrorResponse> | null;
    const code = errorBody?.error ?? "UNKNOWN";
    const message = errorBody?.message ?? `Request failed with ${res.status}`;
    throw new ApiError(res.status, code, message);
  }

  return json as T;
}

function safeJson(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export const api = {
  get: <T>(path: string, query?: RequestOptions["query"], auth?: boolean) =>
    apiRequest<T>(path, { method: "GET", query, auth }),
  post: <T>(path: string, body?: unknown, auth?: boolean) =>
    apiRequest<T>(path, { method: "POST", body, auth }),
  patch: <T>(path: string, body?: unknown, auth?: boolean) =>
    apiRequest<T>(path, { method: "PATCH", body, auth }),
  delete: <T>(path: string, auth?: boolean) => apiRequest<T>(path, { method: "DELETE", auth }),
};
