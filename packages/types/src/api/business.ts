import type { PaginatedResult } from "../common.js";
import type {
  Business,
  BusinessClaim,
  BusinessDetail,
  BusinessOwnerResponse,
  ReviewWithUserAndResponse,
} from "../entities/index.js";

/** GET /api/business/my-businesses — response (full detail per owned business) */
export type MyBusinessesResponse = BusinessDetail[];

/**
 * Dashboard metrics. Unlike the `Business.averageRating` string column,
 * `metrics.averageRating` is converted to a number by the controller.
 * `responseRate` is a 0..1 fraction rounded to 2 decimals.
 */
export interface BusinessDashboardMetrics {
  averageRating: number;
  totalReviews: number;
  responseRate: number;
}

/** GET /api/business/businesses/:businessId/dashboard — response */
export interface BusinessDashboardResponse {
  business: BusinessDetail;
  metrics: BusinessDashboardMetrics;
  recentReviews: ReviewWithUserAndResponse[];
}

/** GET /api/business/businesses/:businessId/reviews — response */
export type BusinessReviewsResponse = PaginatedResult<ReviewWithUserAndResponse>;

/** POST /api/business/businesses/:businessId/update — body */
export interface UpdateBusinessRequest {
  name?: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  profilePictureUrl?: string;
  categoryIds?: string[];
  serviceIds?: string[];
}

/** POST /api/business/businesses/:businessId/update — response */
export type UpdateBusinessResponse = BusinessDetail;

/** POST /api/business/reviews/:reviewId/respond — body */
export interface RespondToReviewRequest {
  text: string;
}

/** POST /api/business/reviews/:reviewId/respond — response (created/updated response row) */
export type RespondToReviewResponse = BusinessOwnerResponse;

/** POST /api/business/claims — body */
export interface SubmitClaimRequest {
  businessId: string;
  evidenceText: string;
  evidenceUrl?: string;
}

/** POST /api/business/claims — response (the created claim row) */
export type SubmitClaimResponse = BusinessClaim;

/** A claim with the business it targets. */
export type ClaimWithBusiness = BusinessClaim & {
  business: Pick<Business, "id" | "name">;
};

/** GET /api/business/claims — response (plain array of the caller's claims) */
export type ClaimStatusResponse = ClaimWithBusiness[];
