import type { PaginatedResult } from "../common.js";
import type {
  BusinessDetail,
  BusinessSummary,
  Category,
  City,
  Report,
  ReportReason,
  Review,
  ReviewWithUserAndResponse,
  Service,
  Township,
  User,
} from "../entities/index.js";

/** GET /api/user/search — query params (UUID filters, not names). */
export interface SearchRequest {
  cityId?: string;
  townshipId?: string;
  categoryId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

/** A single search hit. */
export type SearchResult = BusinessSummary;

/** GET /api/user/search — response */
export type SearchResponse = PaginatedResult<SearchResult>;

/** GET /api/user/businesses/:id/detail — response */
export interface BusinessDetailResponse {
  business: BusinessDetail;
  recentReviews: ReviewWithUserAndResponse[];
}

/**
 * GET /api/user/businesses/:id/reviews — response.
 * Note: this user-facing endpoint returns a plain array (no total);
 * the business/admin variants return `{ results, total }`.
 */
export type UserBusinessReviewsResponse = ReviewWithUserAndResponse[];

/** POST /api/user/businesses/:id/review — body */
export interface CreateReviewRequest {
  rating: number;
  text: string;
  imageUrl?: string;
}

/** POST /api/user/businesses/:id/review — response (the created review row) */
export type CreateReviewResponse = Review;

/** POST /api/user/businesses/:id/report and /api/user/reviews/:id/report — body */
export interface CreateReportRequest {
  reason: ReportReason;
  description?: string;
}

/** POST report endpoints — response (the created report row) */
export type CreateReportResponse = Report;

/** PATCH /api/user/profile and /api/business/profile — body */
export interface UpdateProfileRequest {
  name?: string;
  phoneNumber?: string;
  profilePictureUrl?: string;
}

/** GET/PATCH /api/user/profile and /api/business/profile — response (full user row) */
export type ProfileResponse = User;

/** GET /api/user/townships — query params */
export interface ListTownshipsRequest {
  cityId?: string;
}

/** GET /api/user/cities — response */
export type ListCitiesResponse = City[];

/** GET /api/user/townships — response */
export type ListTownshipsResponse = Township[];

/** GET /api/user/categories — response */
export type ListCategoriesResponse = Category[];

/** GET /api/user/services — response */
export type ListServicesResponse = Service[];
