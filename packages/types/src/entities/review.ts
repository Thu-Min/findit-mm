import type { UserSummary } from "./user.js";

export const ReviewStatus = {
  ACTIVE: "ACTIVE",
  HIDDEN: "HIDDEN",
} as const;
export type ReviewStatus = (typeof ReviewStatus)[keyof typeof ReviewStatus];

export interface Review {
  id: string;
  userId: string;
  businessId: string;
  rating: number;
  text: string;
  imageUrl: string | null;
  status: ReviewStatus;
  hiddenBy: string | null;
  hiddenAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessOwnerResponse {
  id: string;
  reviewId: string;
  userId: string;
  text: string;
  status: ReviewStatus;
  hiddenBy: string | null;
  hiddenAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Review list item as returned by `ReviewService.listByBusiness`:
 * the review row plus its author and the owner response (null when absent —
 * or when the response is hidden and the caller is not an admin).
 * Admin listings (`includeHidden`) use the same shape but may contain
 * HIDDEN reviews/responses with `hiddenBy`/`hiddenAt` populated.
 */
export type ReviewWithUserAndResponse = Review & {
  user: UserSummary;
  response: BusinessOwnerResponse | null;
};

export const ReportTargetType = {
  BUSINESS: "BUSINESS",
  REVIEW: "REVIEW",
} as const;
export type ReportTargetType = (typeof ReportTargetType)[keyof typeof ReportTargetType];

export const ReportReason = {
  SPAM: "SPAM",
  INAPPROPRIATE: "INAPPROPRIATE",
  FAKE: "FAKE",
  OTHER: "OTHER",
} as const;
export type ReportReason = (typeof ReportReason)[keyof typeof ReportReason];

export const ReportStatus = {
  PENDING: "PENDING",
  REVIEWED: "REVIEWED",
  RESOLVED: "RESOLVED",
  DISMISSED: "DISMISSED",
} as const;
export type ReportStatus = (typeof ReportStatus)[keyof typeof ReportStatus];

export interface Report {
  id: string;
  userId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  description: string | null;
  status: ReportStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ClaimStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;
export type ClaimStatus = (typeof ClaimStatus)[keyof typeof ClaimStatus];

export interface BusinessClaim {
  id: string;
  userId: string;
  businessId: string;
  evidenceText: string;
  evidenceUrl: string | null;
  status: ClaimStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export const AuditTargetType = {
  BUSINESS: "BUSINESS",
  REVIEW: "REVIEW",
  REPORT: "REPORT",
  CLAIM: "CLAIM",
  USER: "USER",
  SERVICE: "SERVICE",
  CATEGORY: "CATEGORY",
  CITY: "CITY",
  TOWNSHIP: "TOWNSHIP",
} as const;
export type AuditTargetType = (typeof AuditTargetType)[keyof typeof AuditTargetType];

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  /** jsonb column — arbitrary JSON payload, narrow on the client. */
  details: unknown;
  createdAt: string;
}
