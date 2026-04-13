import type {
  AuditLog,
  Business,
  BusinessClaim,
  Report,
  Review,
  User,
} from "../entities/index.js";

export interface ModerationQueueResponse {
  pendingReports: (Report & {
    reporter: Pick<User, "id" | "name">;
  })[];
  pendingClaims: (BusinessClaim & {
    user: Pick<User, "id" | "name" | "email">;
    business: Pick<Business, "id" | "name">;
  })[];
}

export interface ResolveReportRequest {
  action: "RESOLVED" | "DISMISSED";
}

export interface ResolveClaimRequest {
  action: "APPROVED" | "REJECTED";
  rejectionReason?: string;
}

export interface HideReviewRequest {
  reason: string;
}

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

export interface CreateServiceRequest {
  name: string;
}

export interface CreateCategoryRequest {
  name: string;
}

export interface CreateCityRequest {
  name: string;
}

export interface CreateTownshipRequest {
  name: string;
  cityId: string;
}

export interface InviteAdminRequest {
  email: string;
  name: string;
}

export interface AuditLogResponse {
  entries: (AuditLog & {
    actor: Pick<User, "id" | "name">;
  })[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminBusinessListResponse {
  businesses: (Business & {
    township: { id: string; name: string; city: { id: string; name: string } };
    categories: { id: string; name: string }[];
  })[];
  total: number;
  page: number;
  limit: number;
}
