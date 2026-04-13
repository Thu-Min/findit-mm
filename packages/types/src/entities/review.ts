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

export enum ReviewStatus {
  ACTIVE = "ACTIVE",
  HIDDEN = "HIDDEN",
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

export enum ReportTargetType {
  BUSINESS = "BUSINESS",
  REVIEW = "REVIEW",
}

export enum ReportReason {
  SPAM = "SPAM",
  INAPPROPRIATE = "INAPPROPRIATE",
  FAKE = "FAKE",
  OTHER = "OTHER",
}

export enum ReportStatus {
  PENDING = "PENDING",
  REVIEWED = "REVIEWED",
  RESOLVED = "RESOLVED",
  DISMISSED = "DISMISSED",
}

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

export enum ClaimStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export interface AuditLog {
  id: string;
  actorId: string;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export enum AuditTargetType {
  BUSINESS = "BUSINESS",
  REVIEW = "REVIEW",
  REPORT = "REPORT",
  CLAIM = "CLAIM",
  USER = "USER",
  SERVICE = "SERVICE",
  CATEGORY = "CATEGORY",
  CITY = "CITY",
  TOWNSHIP = "TOWNSHIP",
}
