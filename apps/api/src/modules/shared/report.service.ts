import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { reports } from "../../database/schema/report";
import { AuditLogService } from "./audit-log.service";

export type ReportTargetType = "BUSINESS" | "REVIEW";
export type ReportReason = "SPAM" | "INAPPROPRIATE" | "FAKE" | "OTHER";

export interface CreateReportInput {
  userId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  description?: string;
}

const HOUR_MS = 60 * 60 * 1000;
const MAX_REPORTS_PER_HOUR = 10;

@Injectable()
export class ReportService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly audit: AuditLogService,
  ) {}

  async create(input: CreateReportInput) {
    const since = new Date(Date.now() - HOUR_MS);

    const [perTarget] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(reports)
      .where(
        and(
          eq(reports.userId, input.userId),
          eq(reports.targetType, input.targetType),
          eq(reports.targetId, input.targetId),
          gt(reports.createdAt, since),
        ),
      );
    if ((perTarget?.count ?? 0) > 0) {
      throw new BadRequestException({
        error: "ALREADY_REPORTED",
        message: "You have already reported this recently",
      });
    }

    const [perUser] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(reports)
      .where(and(eq(reports.userId, input.userId), gt(reports.createdAt, since)));
    if ((perUser?.count ?? 0) >= MAX_REPORTS_PER_HOUR) {
      throw new BadRequestException({
        error: "REPORT_RATE_LIMIT",
        message: "Too many reports submitted recently. Try again later.",
      });
    }

    const [report] = await this.db
      .insert(reports)
      .values({
        userId: input.userId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        description: input.description,
      })
      .returning();
    return report;
  }

  async listPending(options: { limit?: number; offset?: number } = {}) {
    const limit = Math.min(options.limit ?? 50, 100);
    const offset = options.offset ?? 0;
    return this.db.query.reports.findMany({
      where: eq(reports.status, "PENDING"),
      orderBy: desc(reports.createdAt),
      limit,
      offset,
      with: { user: { columns: { id: true, name: true } } },
    });
  }

  async resolve(
    reportId: string,
    adminId: string,
    action: "RESOLVED" | "DISMISSED",
  ) {
    const [report] = await this.db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
    if (!report) {
      throw new NotFoundException({ error: "REPORT_NOT_FOUND", message: "Report does not exist" });
    }

    const now = new Date();
    await this.db
      .update(reports)
      .set({
        status: action,
        reviewedBy: adminId,
        reviewedAt: now,
        resolvedAt: action === "RESOLVED" ? now : null,
      })
      .where(eq(reports.id, reportId));

    await this.audit.record({
      actorId: adminId,
      action: `REPORT_${action}`,
      targetType: "REPORT",
      targetId: reportId,
      details: { targetType: report.targetType, targetId: report.targetId },
    });
  }
}
