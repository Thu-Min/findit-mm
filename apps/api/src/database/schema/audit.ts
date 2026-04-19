import { pgTable, uuid, varchar, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { users } from "./user";

export const auditTargetTypeEnum = pgEnum("audit_target_type", [
  "BUSINESS",
  "REVIEW",
  "REPORT",
  "CLAIM",
  "USER",
  "SERVICE",
  "CATEGORY",
  "CITY",
  "TOWNSHIP",
]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id").notNull().references(() => users.id),
  action: varchar("action", { length: 100 }).notNull(),
  targetType: auditTargetTypeEnum("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  details: jsonb("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
