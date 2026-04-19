import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { BusinessOwnership, BusinessOwnershipGuard } from "../../guards/business-ownership.guard";
import { BusinessService } from "../shared/business.service";
import { ClaimService } from "../shared/claim.service";
import { ReviewService } from "../shared/review.service";
import { RespondToReviewDto, SubmitClaimDto, UpdateBusinessDto } from "./dto/business.dto";

@Controller("business")
@UseGuards(ValidTokenGuard)
export class BusinessController {
  constructor(
    private readonly businessService: BusinessService,
    private readonly claimService: ClaimService,
    private readonly reviewService: ReviewService,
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
    const business = await this.businessService.findById(businessId);
    const recentReviews = await this.reviewService.listByBusiness(businessId, { limit: 20 });
    return { business, recentReviews };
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
}
