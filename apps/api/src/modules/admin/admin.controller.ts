import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import type { InviteAdminResponse, OkResponse } from "@findit-mm/types";
import { eq } from "drizzle-orm";
import { AuthenticatedUser, CurrentUser } from "../../common/decorators/current-user.decorator";
import { DATABASE, Database } from "../../database/database.module";
import { AdminRoleGuard } from "../../guards/admin-role.guard";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { users } from "../../database/schema/user";
import { AuditLogService } from "../shared/audit-log.service";
import { BusinessService } from "../shared/business.service";
import { CatalogService } from "../shared/catalog.service";
import { ClaimService } from "../shared/claim.service";
import { ReportService } from "../shared/report.service";
import { ReviewService } from "../shared/review.service";
import {
  AuditLogQueryDto,
  CreateBusinessDto,
  CreateNamedDto,
  CreateTownshipDto,
  HideResponseDto,
  HideReviewDto,
  InviteAdminDto,
  ListBusinessesAdminDto,
  PaginationQueryDto,
  ResolveClaimDto,
  ResolveReportDto,
  UpdateBusinessAdminDto,
  VerifyBusinessDto,
} from "./dto/admin.dto";

@Controller("admin")
@UseGuards(ValidTokenGuard, AdminRoleGuard)
export class AdminController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly auditLog: AuditLogService,
    private readonly businessService: BusinessService,
    private readonly catalog: CatalogService,
    private readonly claimService: ClaimService,
    private readonly reportService: ReportService,
    private readonly reviewService: ReviewService,
  ) {}

  @Get("moderation/queue")
  async moderationQueue() {
    const [pendingReports, pendingClaims] = await Promise.all([
      this.reportService.listPending(),
      this.claimService.listPending(),
    ]);
    return { pendingReports, pendingClaims };
  }

  @Post("moderation/reports/:id/resolve")
  async resolveReport(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ResolveReportDto,
  ): Promise<OkResponse> {
    await this.reportService.resolve(id, user.id, dto.action);
    return { ok: true };
  }

  @Post("moderation/claims/:id/resolve")
  async resolveClaim(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ResolveClaimDto,
  ): Promise<OkResponse> {
    await this.claimService.resolve(id, user.id, dto.action, dto.rejectionReason);
    return { ok: true };
  }

  @Post("moderation/reviews/:id/hide")
  async hideReview(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: HideReviewDto,
  ): Promise<OkResponse> {
    await this.reviewService.hide(id, user.id, dto.reason);
    return { ok: true };
  }

  @Patch("responses/:id/hide")
  async hideResponse(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: HideResponseDto,
  ): Promise<OkResponse> {
    await this.reviewService.hideResponse(id, user.id, dto.reason);
    return { ok: true };
  }

  @Get("businesses")
  async listBusinesses(@Query() query: ListBusinessesAdminDto) {
    return this.businessService.listForAdmin({
      status: query.status,
      cityId: query.cityId,
      townshipId: query.townshipId,
      categoryId: query.categoryId,
      query: query.q,
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Get("businesses/:id/reviews")
  async listBusinessReviews(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    const [results, total] = await Promise.all([
      this.reviewService.listByBusiness(id, { ...query, includeHidden: true }),
      this.reviewService.countByBusiness(id, { includeHidden: true }),
    ]);
    return { results, total };
  }

  @Patch("businesses/:id/verify")
  async verifyBusiness(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: VerifyBusinessDto,
  ) {
    const business = await this.businessService.setVerified(id, dto.isVerified);
    await this.auditLog.record({
      actorId: user.id,
      action: dto.isVerified ? "BUSINESS_VERIFIED" : "BUSINESS_UNVERIFIED",
      targetType: "BUSINESS",
      targetId: id,
    });
    return business;
  }

  @Post("businesses")
  async createBusiness(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBusinessDto) {
    const business = await this.businessService.create(dto);
    await this.auditLog.record({
      actorId: user.id,
      action: "BUSINESS_CREATED",
      targetType: "BUSINESS",
      targetId: business.id,
    });
    return business;
  }

  @Post("businesses/:id/update")
  async updateBusiness(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBusinessAdminDto,
  ) {
    if (dto.status) {
      await this.businessService.setStatus(id, dto.status);
      await this.auditLog.record({
        actorId: user.id,
        action: `BUSINESS_${dto.status}`,
        targetType: "BUSINESS",
        targetId: id,
      });
    }

    const { status, ...rest } = dto;
    const hasOtherFields = Object.values(rest).some((v) => v !== undefined);
    if (!hasOtherFields) {
      return this.businessService.findById(id);
    }

    const business = await this.businessService.update(id, rest);
    await this.auditLog.record({
      actorId: user.id,
      action: "BUSINESS_UPDATED",
      targetType: "BUSINESS",
      targetId: id,
    });
    return business;
  }

  @Post("cities")
  async createCity(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateNamedDto) {
    return this.catalog.createCity(dto.name, user.id);
  }

  @Post("townships")
  async createTownship(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTownshipDto) {
    return this.catalog.createTownship(dto.name, dto.cityId, user.id);
  }

  @Post("categories")
  async createCategory(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateNamedDto) {
    return this.catalog.createCategory(dto.name, user.id);
  }

  @Post("services")
  async createService(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateNamedDto) {
    return this.catalog.createService(dto.name, user.id);
  }

  @Get("audit-log")
  async getAuditLog(@Query() query: AuditLogQueryDto) {
    return this.auditLog.query(query);
  }

  @Post("admins/invite")
  async inviteAdmin(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: InviteAdminDto,
  ): Promise<InviteAdminResponse> {
    const [existing] = await this.db.select().from(users).where(eq(users.email, dto.email)).limit(1);
    let created;
    if (existing) {
      const [updated] = await this.db
        .update(users)
        .set({ role: "ADMIN" })
        .where(eq(users.id, existing.id))
        .returning();
      created = updated;
    } else {
      const [inserted] = await this.db
        .insert(users)
        .values({ email: dto.email, name: dto.name, role: "ADMIN", emailVerified: false })
        .returning();
      created = inserted;
    }

    await this.auditLog.record({
      actorId: user.id,
      action: "ADMIN_INVITED",
      targetType: "USER",
      targetId: created.id,
      details: { email: dto.email },
    });

    return { id: created.id, email: created.email, name: created.name };
  }
}
