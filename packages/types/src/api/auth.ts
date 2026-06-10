import type { User } from "../entities/index.js";

/** POST /api/auth/request-otp — body */
export interface RequestOtpRequest {
  email: string;
}

/** POST /api/auth/request-otp — 200 response */
export interface RequestOtpResponse {
  message: string;
}

/** POST /api/auth/verify-otp — body */
export interface VerifyOtpRequest {
  email: string;
  code: string;
}

/** POST /api/auth/refresh and /api/auth/logout — body */
export interface RefreshTokenRequest {
  refreshToken: string;
}

/** The user payload embedded in auth responses. */
export type AuthSessionUser = Pick<
  User,
  "id" | "name" | "email" | "profilePictureUrl" | "emailVerified" | "role"
>;

/** POST /api/auth/verify-otp and /api/auth/refresh — 200 response */
export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthSessionUser;
}

/** POST /api/auth/logout — 204, no body */
export type LogoutResponse = void;
