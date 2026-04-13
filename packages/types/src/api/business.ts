import type { Business, BusinessClaim, Category, Review, Service, Township, User } from "../entities/index.js";

export interface MyBusinessesResponse {
  businesses: (Pick<Business, "id" | "name" | "averageRating" | "reviewCount" | "status"> & {
    township: Pick<Township, "id" | "name">;
  })[];
}

export interface BusinessDashboardResponse {
  business: Business & {
    township: Township;
    categories: Category[];
    services: Service[];
  };
  recentReviews: (Review & {
    user: Pick<User, "id" | "name" | "profilePictureUrl">;
    response: { text: string; createdAt: string } | null;
  })[];
  metrics: {
    totalReviews: number;
    averageRating: number;
    responseRate: number;
  };
}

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

export interface RespondToReviewRequest {
  text: string;
}

export interface SubmitClaimRequest {
  businessId: string;
  evidenceText: string;
  evidenceUrl?: string;
}

export interface ClaimStatusResponse {
  claims: (BusinessClaim & {
    business: Pick<Business, "id" | "name">;
  })[];
}
