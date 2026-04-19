import { pgTable, uuid, varchar, text, boolean, timestamp, integer, numeric, primaryKey, pgEnum } from "drizzle-orm/pg-core";
import { townships } from "./location";
import { categories, services } from "./catalog";

export const businessStatusEnum = pgEnum("business_status", ["ACTIVE", "SUSPENDED", "REMOVED"]);

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  address: varchar("address", { length: 500 }).notNull(),
  profilePictureUrl: varchar("profile_picture_url", { length: 500 }),
  townshipId: uuid("township_id").notNull().references(() => townships.id),
  status: businessStatusEnum("status").notNull().default("ACTIVE"),
  isVerified: boolean("is_verified").notNull().default(false),
  averageRating: numeric("average_rating", { precision: 3, scale: 2 }).notNull().default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  removedAt: timestamp("removed_at", { withTimezone: true }),
});

export const businessCategories = pgTable("business_categories", {
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
}, (table) => [
  primaryKey({ columns: [table.businessId, table.categoryId] }),
]);

export const businessServices = pgTable("business_services", {
  businessId: uuid("business_id").notNull().references(() => businesses.id, { onDelete: "cascade" }),
  serviceId: uuid("service_id").notNull().references(() => services.id, { onDelete: "cascade" }),
}, (table) => [
  primaryKey({ columns: [table.businessId, table.serviceId] }),
]);
