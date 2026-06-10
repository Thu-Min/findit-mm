import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { BusinessOwnership, BusinessOwnershipGuard } from "../../guards/business-ownership.guard";
import { BusinessService } from "../shared/business.service";
import { ClaimService } from "../shared/claim.service";
import { ReviewService } from "../shared/review.service";
import { UserService } from "../shared/user.service";
import {
  PaginationDto,
  RespondToReviewDto,
  SubmitClaimDto,
  UpdateBusinessDto,
  UpdateProfileDto,
} from "./dto/business.dto";

@Controller("business")
@UseGuards(ValidTokenGuard)
export class BusinessController {
  constructor(
    private readonly businessService: BusinessService,
    private readonly claimService: ClaimService,
    private readonly reviewService: ReviewService,
    private readonly userService: UserService,
  ) {}

  @Get("my-businesses")
  async myBusinesses(@CurrentUser() user: AuthenticatedUser) {
    const ids = await this.claimService.listApprovedForUser(user.id);
    const list = await Promise.all(ids.map((id) => this.businessService.findById(id).catch(() => null)));
    return list.filter((b): b is NonNullable<typeof b> => b !== null);
  }

  @Get("businesses/:businessId/dashboard")
  @UseGuards(BusinessOwnershipGuard)
  @BusinessOwnership("businessId")
  async dashboard(@Param("businessId", ParseUUIDPipe) businessId: string) {
    const [business, stats, recentReviews] = await Promise.all([
      this.businessService.findById(businessId),
      this.reviewService.getResponseStats(businessId),
      this.reviewService.listByBusiness(businessId, { limit: 20 }),
    ]);
    return {
      business,
      metrics: {
        averageRating: Number(business.averageRating),
        totalReviews: stats.totalReviews,
        responseRate: stats.responseRate,
      },
      recentReviews,
    };
  }

  @Get("businesses/:businessId/reviews")
  @UseGuards(BusinessOwnershipGuard)
  @BusinessOwnership("businessId")
  async reviews(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @Query() pagination: PaginationDto,
  ) {
    const [results, total] = await Promise.all([
      this.reviewService.listByBusiness(businessId, pagination),
      this.reviewService.countByBusiness(businessId),
    ]);
    return { results, total };
  }

  @Post("businesses/:businessId/update")
  @UseGuards(BusinessOwnershipGuard)
  @BusinessOwnership("businessId")
  async update(
    @Param("businessId", ParseUUIDPipe) businessId: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businessService.update(businessId, dto);
  }

  @Post("reviews/:reviewId/respond")
  async respond(
    @Param("reviewId", ParseUUIDPipe) reviewId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RespondToReviewDto,
  ) {
    return this.reviewService.respond(reviewId, user.id, dto.text);
  }

  @Post("claims")
  async submitClaim(@CurrentUser() user: AuthenticatedUser, @Body() dto: SubmitClaimDto) {
    return this.claimService.create({
      userId: user.id,
      businessId: dto.businessId,
      evidenceText: dto.evidenceText,
      evidenceUrl: dto.evidenceUrl,
    });
  }

  @Get("claims")
  async myClaims(@CurrentUser() user: AuthenticatedUser) {
    return this.claimService.listByUser(user.id);
  }

  @Get("profile")
  async profile(@CurrentUser() user: AuthenticatedUser) {
    return this.userService.findById(user.id);
  }

  @Patch("profile")
  async updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.userService.updateProfile(user.id, dto);
  }
}
