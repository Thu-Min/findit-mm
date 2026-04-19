import { pgTable, uuid, varchar, text, integer, timestamp, unique, pgEnum } from "drizzle-orm/pg-core";
import { users } from "./user";
import { businesses } from "./business";

export const reviewStatusEnum = pgEnum("review_status", ["ACTIVE", "HIDDEN"]);

export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id),
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  rating: integer("rating").notNull(),
  text: text("text").notNull(),
  imageUrl: varchar("image_url", { length: 500 }),
  status: reviewStatusEnum("status").notNull().default("ACTIVE"),
  hiddenBy: uuid("hidden_by").references(() => users.id),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  unique("review_user_business_unique").on(table.userId, table.businessId),
]);

export const businessOwnerResponses = pgTable("business_owner_responses", {
  id: uuid("id").defaultRandom().primaryKey(),
  reviewId: uuid("review_id").notNull().references(() => reviews.id).unique(),
  userId: uuid("user_id").notNull().references(() => users.id),
  text: text("text").notNull(),
  status: reviewStatusEnum("status").notNull().default("ACTIVE"),
  hiddenBy: uuid("hidden_by").references(() => users.id),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
