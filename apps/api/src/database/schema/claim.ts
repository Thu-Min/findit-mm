import { pgTable, uuid, text, varchar, timestamp, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./user";
import { businesses } from "./business";

export const claimStatusEnum = pgEnum("claim_status", ["PENDING", "APPROVED", "REJECTED"]);

export const businessClaims = pgTable("business_claims", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id),
  businessId: uuid("business_id").notNull().references(() => businesses.id),
  evidenceText: text("evidence_text").notNull(),
  evidenceUrl: varchar("evidence_url", { length: 500 }),
  status: claimStatusEnum("status").notNull().default("PENDING"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  uniqueIndex("business_claims_active_business_unique")
    .on(table.businessId)
    .where(sql`${table.status} IN ('PENDING', 'APPROVED')`),
]);
