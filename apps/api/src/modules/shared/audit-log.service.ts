import { Inject, Injectable } from "@nestjs/common";
import { DATABASE, Database } from "../../database/database.module";
import { auditLogs } from "../../database/schema/audit";

export type AuditTargetType =
  | "BUSINESS"
  | "REVIEW"
  | "REPORT"
  | "CLAIM"
  | "USER"
  | "SERVICE"
  | "CATEGORY"
  | "CITY"
  | "TOWNSHIP";

export interface AuditLogInput {
  actorId: string;
  action: string;
  targetType: AuditTargetType;
  targetId: string;
  details?: Record<string, unknown>;
}

@Injectable()
export class AuditLogService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async record(input: AuditLogInput): Promise<void> {
    await this.db.insert(auditLogs).values({
      actorId: input.actorId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      details: input.details ?? null,
    });
  }

  async query(options: { limit?: number; offset?: number } = {}) {
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;
    const entries = await this.db.query.auditLogs.findMany({
      limit,
      offset,
      orderBy: (logs, { desc }) => desc(logs.createdAt),
      with: { actor: { columns: { id: true, name: true } } },
    });
    return entries;
  }
}
