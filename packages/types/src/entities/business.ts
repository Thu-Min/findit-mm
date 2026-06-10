export const BusinessStatus = {
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  REMOVED: "REMOVED",
} as const;
export type BusinessStatus = (typeof BusinessStatus)[keyof typeof BusinessStatus];

/**
 * A business row as the API serializes it.
 *
 * Note: `averageRating` is a Postgres `numeric` column — Drizzle (and
 * therefore the JSON wire format) represents it as a *string*, e.g. "4.50".
 * Use `Number(business.averageRating)` on the client when you need math.
 */
export interface Business {
  id: string;
  name: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string;
  profilePictureUrl: string | null;
  townshipId: string;
  status: BusinessStatus;
  isVerified: boolean;
  averageRating: string;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
  removedAt: string | null;
}

export interface Category {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Service {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface City {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Township {
  id: string;
  name: string;
  cityId: string;
  createdAt: string;
  updatedAt: string;
}

export type TownshipWithCity = Township & { city: City };

/** Junction row returned by Drizzle relational queries (`businessCategories`). */
export interface BusinessCategoryLink {
  businessId: string;
  categoryId: string;
  category: Category;
}

/** Junction row returned by Drizzle relational queries (`businessServices`). */
export interface BusinessServiceLink {
  businessId: string;
  serviceId: string;
  service: Service;
}

/** Search-result row: business + township + categories (no services, no city). */
export type BusinessSummary = Business & {
  township: Township;
  businessCategories: BusinessCategoryLink[];
};

/** Full business shape from `BusinessService.findById` (detail, dashboard, updates). */
export type BusinessDetail = Business & {
  township: TownshipWithCity;
  businessCategories: BusinessCategoryLink[];
  businessServices: BusinessServiceLink[];
};
