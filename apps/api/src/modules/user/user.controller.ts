import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { CurrentUser, AuthenticatedUser } from "../../common/decorators/current-user.decorator";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { BusinessService } from "../shared/business.service";
import { CatalogService } from "../shared/catalog.service";
import { ReportService } from "../shared/report.service";
import { ReviewService } from "../shared/review.service";
import { UserService } from "../shared/user.service";
import {
  CreateReportDto,
  CreateReviewDto,
  PaginationDto,
  SearchDto,
  UpdateProfileDto,
} from "./dto/user.dto";

@Controller("user")
@UseGuards(ValidTokenGuard)
export class UserController {
  constructor(
    private readonly businessService: BusinessService,
    private readonly reviewService: ReviewService,
    private readonly reportService: ReportService,
    private readonly userService: UserService,
    private readonly catalog: CatalogService,
  ) {}

  @Get("search")
  async search(@Query() query: SearchDto) {
    return this.businessService.search({
      cityId: query.cityId,
      townshipId: query.townshipId,
      categoryId: query.categoryId,
      query: query.q,
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Get("businesses/:id/detail")
  async businessDetail(@Param("id", ParseUUIDPipe) id: string) {
    const business = await this.businessService.findById(id);
    const recentReviews = await this.reviewService.listByBusiness(id, { limit: 5 });
    return { business, recentReviews };
  }

  @Get("businesses/:id/reviews")
  async businessReviews(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() pagination: PaginationDto,
  ) {
    return this.reviewService.listByBusiness(id, pagination);
  }

  @Post("businesses/:id/review")
  async createReview(
    @Param("id", ParseUUIDPipe) businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewService.create({
      userId: user.id,
      businessId,
      rating: dto.rating,
      text: dto.text,
      imageUrl: dto.imageUrl,
    });
  }

  @Post("businesses/:id/report")
  @Throttle({ default: { limit: 1, ttl: 60 * 60 * 1000 } })
  async reportBusiness(
    @Param("id", ParseUUIDPipe) businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReportDto,
  ) {
    return this.reportService.create({
      userId: user.id,
      targetType: "BUSINESS",
      targetId: businessId,
      reason: dto.reason,
      description: dto.description,
    });
  }

  @Post("reviews/:id/report")
  @Throttle({ default: { limit: 1, ttl: 60 * 60 * 1000 } })
  async reportReview(
    @Param("id", ParseUUIDPipe) reviewId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReportDto,
  ) {
    return this.reportService.create({
      userId: user.id,
      targetType: "REVIEW",
      targetId: reviewId,
      reason: dto.reason,
      description: dto.description,
    });
  }

  @Get("profile")
  async profile(@CurrentUser() user: AuthenticatedUser) {
    return this.userService.findById(user.id);
  }

  @Patch("profile")
  async updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.userService.updateProfile(user.id, dto);
  }

  @Get("cities")
  async cities() {
    return this.catalog.listCities();
  }

  @Get("townships")
  async townships(@Query("cityId") cityId?: string) {
    return this.catalog.listTownships(cityId);
  }

  @Get("categories")
  async categories() {
    return this.catalog.listCategories();
  }

  @Get("services")
  async services() {
    return this.catalog.listServices();
  }
}
