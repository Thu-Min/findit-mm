import type { PaginatedResult, PaginationQuery } from "../common.js";
import type {
  AuditLog,
  Business,
  BusinessCategoryLink,
  BusinessClaim,
  BusinessDetail,
  BusinessStatus,
  Category,
  City,
  Report,
  ReviewWithUserAndResponse,
  Service,
  Township,
  TownshipWithCity,
  User,
} from "../entities/index.js";
import type { UpdateBusinessRequest } from "./business.js";

/** A pending report with its reporter. */
export type ReportWithReporter = Report & {
  user: Pick<User, "id" | "name">;
};

/** A pending claim with claimant and target business. */
export type PendingClaim = BusinessClaim & {
  user: Pick<User, "id" | "name" | "email">;
  business: Pick<Business, "id" | "name">;
};

/** GET /api/admin/moderation/queue — response */
export interface ModerationQueueResponse {
  pendingReports: ReportWithReporter[];
  pendingClaims: PendingClaim[];
}

/** POST /api/admin/moderation/reports/:id/resolve — body */
export interface ResolveReportRequest {
  action: "RESOLVED" | "DISMISSED";
}

/** POST /api/admin/moderation/claims/:id/resolve — body */
export interface ResolveClaimRequest {
  action: "APPROVED" | "REJECTED";
  rejectionReason?: string;
}

/** POST /api/admin/moderation/reviews/:id/hide — body */
export interface HideReviewRequest {
  reason: string;
}

/** PATCH /api/admin/responses/:id/hide — body */
export interface HideResponseRequest {
  reason: string;
}

/** GET /api/admin/businesses — query params */
export interface ListBusinessesAdminRequest extends PaginationQuery {
  status?: BusinessStatus;
  cityId?: string;
  townshipId?: string;
  categoryId?: string;
  q?: string;
}

/** A row in the admin business list (includes status + isVerified via Business). */
export type AdminBusinessListItem = Business & {
  township: TownshipWithCity;
  businessCategories: BusinessCategoryLink[];
};

/** GET /api/admin/businesses — response ({ results, total }) */
export type AdminBusinessListResponse = PaginatedResult<AdminBusinessListItem>;

/**
 * GET /api/admin/businesses/:id/reviews — response.
 * Includes HIDDEN reviews and responses (status/hiddenBy/hiddenAt populated).
 */
export type AdminBusinessReviewsResponse = PaginatedResult<ReviewWithUserAndResponse>;

/** PATCH /api/admin/businesses/:id/verify — body */
export interface VerifyBusinessRequest {
  isVerified: boolean;
}

/** PATCH /api/admin/businesses/:id/verify — response (bare business row, no relations) */
export type VerifyBusinessResponse = Business;

/** POST /api/admin/businesses — body */
export interface CreateBusinessRequest {
  name: string;
  description?: string;
  email?: string;
  phone?: string;
  address: string;
  townshipId: string;
  categoryIds: string[];
  serviceIds?: string[];
}

/** POST /api/admin/businesses — response (bare business row, no relations) */
export type CreateBusinessResponse = Business;

/** POST /api/admin/businesses/:id/update — body (admin can also set status) */
export interface UpdateBusinessAdminRequest extends UpdateBusinessRequest {
  status?: BusinessStatus;
}

/** POST /api/admin/businesses/:id/update — response */
export type UpdateBusinessAdminResponse = BusinessDetail;

/** POST /api/admin/cities — body */
export interface CreateCityRequest {
  name: string;
}

/** POST /api/admin/categories — body */
export interface CreateCategoryRequest {
  name: string;
}

/** POST /api/admin/services — body */
export interface CreateServiceRequest {
  name: string;
}

/** POST /api/admin/townships — body */
export interface CreateTownshipRequest {
  name: string;
  cityId: string;
}

export type CreateCityResponse = City;
export type CreateTownshipResponse = Township;
export type CreateCategoryResponse = Category;
export type CreateServiceResponse = Service;

/** GET /api/admin/audit-log — query params */
export type AuditLogQuery = PaginationQuery;

/** An audit log entry with its actor. */
export type AuditLogEntry = AuditLog & {
  actor: Pick<User, "id" | "name">;
};

/** GET /api/admin/audit-log — response (plain array) */
export type AuditLogResponse = AuditLogEntry[];

/** POST /api/admin/admins/invite — body */
export interface InviteAdminRequest {
  email: string;
  name: string;
}

/** POST /api/admin/admins/invite — response */
export interface InviteAdminResponse {
  id: string;
  email: string;
  name: string;
}
