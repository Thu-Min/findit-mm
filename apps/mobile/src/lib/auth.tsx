import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  AuthSessionUser,
  AuthTokenResponse,
  ProfileResponse,
  RefreshTokenRequest,
  RequestOtpRequest,
  RequestOtpResponse,
  VerifyOtpRequest,
} from "@findit-mm/types";
import { api, setUnauthorizedHandler } from "./api";
import { tokenStorage } from "./storage";

export type AuthUser = AuthSessionUser;

interface AuthContextValue {
  user: AuthUser | null;
  status: "loading" | "authenticated" | "unauthenticated";
  requestOtp: (email: string) => Promise<void>;
  verifyOtp: (email: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<"loading" | "authenticated" | "unauthenticated">("loading");

  const handleSignedOut = useCallback(() => {
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleSignedOut);
  }, [handleSignedOut]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { accessToken, refreshToken } = await tokenStorage.get();
      if (!accessToken && !refreshToken) {
        if (!cancelled) setStatus("unauthenticated");
        return;
      }
      try {
        const profile = await api.get<ProfileResponse>("/user/profile");
        if (!cancelled) {
          setUser(profile);
          setStatus("authenticated");
        }
      } catch {
        if (!cancelled) {
          await tokenStorage.clear();
          setStatus("unauthenticated");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const requestOtp = useCallback(async (email: string) => {
    await api.post<RequestOtpResponse>("/auth/request-otp", { email } satisfies RequestOtpRequest, false);
  }, []);

  const verifyOtp = useCallback(async (email: string, code: string) => {
    const result = await api.post<AuthTokenResponse>(
      "/auth/verify-otp",
      { email, code } satisfies VerifyOtpRequest,
      false,
    );
    await tokenStorage.set(result.accessToken, result.refreshToken);
    setUser(result.user);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    const { refreshToken } = await tokenStorage.get();
    if (refreshToken) {
      try {
        await api.post("/auth/logout", { refreshToken } satisfies RefreshTokenRequest, false);
      } catch {
        // best-effort; token may already be invalid
      }
    }
    await tokenStorage.clear();
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await api.get<ProfileResponse>("/user/profile");
    setUser(profile);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, requestOtp, verifyOtp, logout, refreshProfile, setUser }),
    [user, status, requestOtp, verifyOtp, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
