import type { Business, Category, City, Review, Service, Township, User } from "../entities/index.js";

export interface RequestOtpRequest {
  email: string;
}

export interface RequestOtpResponse {
  message: string;
}

export interface VerifyOtpRequest {
  email: string;
  code: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  user: Pick<User, "id" | "name" | "email" | "profilePictureUrl" | "emailVerified">;
}

export interface SearchRequest {
  city?: string;
  township?: string;
  category?: string;
  q?: string;
}

export interface SearchResult {
  id: string;
  name: string;
  address: string;
  profilePictureUrl: string | null;
  averageRating: number;
  reviewCount: number;
  categories: Pick<Category, "id" | "name">[];
  township: Pick<Township, "id" | "name">;
}

export interface BusinessDetailResponse {
  business: Business & {
    township: Township & { city: City };
    categories: Category[];
    services: Service[];
  };
  recentReviews: (Review & {
    user: Pick<User, "id" | "name" | "profilePictureUrl">;
  })[];
}

export interface CreateReviewRequest {
  rating: number;
  text: string;
  imageUrl?: string;
}

export interface CreateReportRequest {
  reason: "SPAM" | "INAPPROPRIATE" | "FAKE" | "OTHER";
  description?: string;
}

export interface UpdateProfileRequest {
  name?: string;
  phoneNumber?: string;
  profilePictureUrl?: string;
}
