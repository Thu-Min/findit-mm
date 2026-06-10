/**
 * Shared API plumbing: error envelope, error codes, pagination.
 *
 * Error codes are the union of every code the API can emit:
 * codes thrown explicitly in services/guards/auth, the fallback codes
 * produced by the GlobalExceptionFilter, and the codes listed in
 * ARCHITECTURE.md section 9.
 */

export type ApiErrorCode =
  // Auth / OTP
  | "INVALID_OTP"
  | "OTP_EXPIRED"
  | "OTP_MAX_ATTEMPTS"
  | "OTP_RATE_LIMIT"
  | "TOKEN_EXPIRED"
  | "TOKEN_INVALID"
  | "TOKEN_REUSE_DETECTED"
  | "REFRESH_TOKEN_EXPIRED"
  | "USER_INACTIVE"
  // Authorization
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_BUSINESS_OWNER"
  | "EMAIL_NOT_VERIFIED"
  | "BUSINESS_ID_MISSING"
  // Business rules
  | "REVIEW_ALREADY_EXISTS"
  | "REVIEW_NOT_FOUND"
  | "RESPONSE_NOT_FOUND"
  | "BUSINESS_NOT_FOUND"
  | "BUSINESS_SUSPENDED"
  | "CANNOT_REVIEW_OWN_BUSINESS"
  | "CLAIM_ALREADY_EXISTS"
  | "CLAIM_NOT_FOUND"
  | "CLAIM_NOT_PENDING"
  | "REJECTION_REASON_REQUIRED"
  | "REPORT_NOT_FOUND"
  | "ALREADY_REPORTED"
  | "REPORT_RATE_LIMIT"
  | "USER_NOT_FOUND"
  // Catalog
  | "CITY_EXISTS"
  | "CITY_NOT_FOUND"
  | "TOWNSHIP_EXISTS"
  | "CATEGORY_EXISTS"
  | "SERVICE_EXISTS"
  // Validation
  | "VALIDATION_FAILED"
  | "INVALID_RATING"
  // Global exception filter fallbacks
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "SYSTEM_MAINTENANCE"
  | "ERROR";

/** Every error from the API uses this envelope (GlobalExceptionFilter). */
export interface ApiErrorResponse {
  statusCode: number;
  error: ApiErrorCode;
  message: string;
  details?: unknown;
}

/** Mutation acknowledgement used by admin moderation endpoints. */
export interface OkResponse {
  ok: true;
}

/** Standard limit/offset query for paginated list endpoints. */
export interface PaginationQuery {
  limit?: number;
  offset?: number;
}

/** Standard paginated list envelope ({ results, total }). */
export interface PaginatedResult<T> {
  results: T[];
  total: number;
}
