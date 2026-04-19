import { relations } from "drizzle-orm";
import { users } from "./user";
import { cities, townships } from "./location";
import { categories, services } from "./catalog";
import { businesses, businessCategories, businessServices } from "./business";
import { reviews, businessOwnerResponses } from "./review";
import { reports } from "./report";
import { businessClaims } from "./claim";
import { auditLogs } from "./audit";
import { refreshTokens } from "./auth";

export const usersRelations = relations(users, ({ many }) => ({
  reviews: many(reviews),
  reports: many(reports),
  businessClaims: many(businessClaims),
  auditLogs: many(auditLogs),
  refreshTokens: many(refreshTokens),
}));

export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  user: one(users, { fields: [refreshTokens.userId], references: [users.id] }),
}));

export const citiesRelations = relations(cities, ({ many }) => ({
  townships: many(townships),
}));

export const townshipsRelations = relations(townships, ({ one, many }) => ({
  city: one(cities, { fields: [townships.cityId], references: [cities.id] }),
  businesses: many(businesses),
}));

export const businessesRelations = relations(businesses, ({ one, many }) => ({
  township: one(townships, { fields: [businesses.townshipId], references: [townships.id] }),
  businessCategories: many(businessCategories),
  businessServices: many(businessServices),
  reviews: many(reviews),
  claims: many(businessClaims),
}));

export const businessCategoriesRelations = relations(businessCategories, ({ one }) => ({
  business: one(businesses, { fields: [businessCategories.businessId], references: [businesses.id] }),
  category: one(categories, { fields: [businessCategories.categoryId], references: [categories.id] }),
}));

export const businessServicesRelations = relations(businessServices, ({ one }) => ({
  business: one(businesses, { fields: [businessServices.businessId], references: [businesses.id] }),
  service: one(services, { fields: [businessServices.serviceId], references: [services.id] }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  businessCategories: many(businessCategories),
}));

export const servicesRelations = relations(services, ({ many }) => ({
  businessServices: many(businessServices),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
  business: one(businesses, { fields: [reviews.businessId], references: [businesses.id] }),
  response: one(businessOwnerResponses),
}));

export const businessOwnerResponsesRelations = relations(businessOwnerResponses, ({ one }) => ({
  review: one(reviews, { fields: [businessOwnerResponses.reviewId], references: [reviews.id] }),
  user: one(users, { fields: [businessOwnerResponses.userId], references: [users.id] }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  user: one(users, { fields: [reports.userId], references: [users.id] }),
  reviewedByUser: one(users, { fields: [reports.reviewedBy], references: [users.id] }),
}));

export const businessClaimsRelations = relations(businessClaims, ({ one }) => ({
  user: one(users, { fields: [businessClaims.userId], references: [users.id] }),
  business: one(businesses, { fields: [businessClaims.businessId], references: [businesses.id] }),
  reviewedByUser: one(users, { fields: [businessClaims.reviewedBy], references: [users.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, { fields: [auditLogs.actorId], references: [users.id] }),
}));
