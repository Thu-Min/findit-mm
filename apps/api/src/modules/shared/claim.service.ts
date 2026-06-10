import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { businessClaims } from "../../database/schema/claim";
import { AuditLogService } from "./audit-log.service";
import { BusinessService } from "./business.service";

export interface CreateClaimInput {
  userId: string;
  businessId: string;
  evidenceText: string;
  evidenceUrl?: string;
}

@Injectable()
export class ClaimService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly audit: AuditLogService,
    private readonly businessService: BusinessService,
  ) {}

  async create(input: CreateClaimInput) {
    await this.businessService.requireActive(input.businessId);

    const [existing] = await this.db
      .select()
      .from(businessClaims)
      .where(
        and(
          eq(businessClaims.businessId, input.businessId),
          inArray(businessClaims.status, ["PENDING", "APPROVED"]),
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictException({
        error: "CLAIM_ALREADY_EXISTS",
        message: "This business already has an active claim",
      });
    }

    try {
      const [claim] = await this.db
        .insert(businessClaims)
        .values({
          userId: input.userId,
          businessId: input.businessId,
          evidenceText: input.evidenceText,
          evidenceUrl: input.evidenceUrl,
        })
        .returning();
      return claim;
    } catch (err) {
      if (err instanceof Error && err.message.includes("business_claims_active_business_unique")) {
        throw new ConflictException({
          error: "CLAIM_ALREADY_EXISTS",
          message: "This business already has an active claim",
        });
      }
      throw err;
    }
  }

  async listPending() {
    return this.db.query.businessClaims.findMany({
      where: eq(businessClaims.status, "PENDING"),
      orderBy: desc(businessClaims.createdAt),
      with: {
        user: { columns: { id: true, name: true, email: true } },
        business: { columns: { id: true, name: true } },
      },
    });
  }

  async listByUser(userId: string) {
    return this.db.query.businessClaims.findMany({
      where: eq(businessClaims.userId, userId),
      orderBy: desc(businessClaims.createdAt),
      with: { business: { columns: { id: true, name: true } } },
    });
  }

  async resolve(
    claimId: string,
    adminId: string,
    action: "APPROVED" | "REJECTED",
    rejectionReason?: string,
  ) {
    const [claim] = await this.db.select().from(businessClaims).where(eq(businessClaims.id, claimId)).limit(1);
    if (!claim) {
      throw new NotFoundException({ error: "CLAIM_NOT_FOUND", message: "Claim does not exist" });
    }
    if (claim.status !== "PENDING") {
      throw new BadRequestException({
        error: "CLAIM_NOT_PENDING",
        message: "This claim has already been reviewed",
      });
    }
    if (action === "REJECTED" && !rejectionReason) {
      throw new BadRequestException({
        error: "REJECTION_REASON_REQUIRED",
        message: "A rejection reason is required when rejecting a claim",
      });
    }

    await this.db
      .update(businessClaims)
      .set({
        status: action,
        reviewedBy: adminId,
        reviewedAt: new Date(),
        rejectionReason: action === "REJECTED" ? rejectionReason : null,
      })
      .where(eq(businessClaims.id, claimId));

    await this.audit.record({
      actorId: adminId,
      action: `CLAIM_${action}`,
      targetType: "CLAIM",
      targetId: claimId,
      details: {
        businessId: claim.businessId,
        userId: claim.userId,
        ...(rejectionReason ? { rejectionReason } : {}),
      },
    });
  }

  async listApprovedForUser(userId: string): Promise<string[]> {
    const rows = await this.db
      .select({ businessId: businessClaims.businessId })
      .from(businessClaims)
      .where(and(eq(businessClaims.userId, userId), eq(businessClaims.status, "APPROVED")));
    return rows.map((r) => r.businessId);
  }
}
