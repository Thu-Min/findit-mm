import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { reviews, businessOwnerResponses } from "../../database/schema/review";
import { businesses } from "../../database/schema/business";
import { businessClaims } from "../../database/schema/claim";
import { users } from "../../database/schema/user";
import { BusinessService } from "./business.service";
import { AuditLogService } from "./audit-log.service";

export interface CreateReviewInput {
  userId: string;
  businessId: string;
  rating: number;
  text: string;
  imageUrl?: string;
}

@Injectable()
export class ReviewService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly businessService: BusinessService,
    private readonly audit: AuditLogService,
  ) {}

  async create(input: CreateReviewInput) {
    if (input.rating < 1 || input.rating > 5) {
      throw new BadRequestException({ error: "INVALID_RATING", message: "Rating must be between 1 and 5" });
    }

    const [user] = await this.db.select().from(users).where(eq(users.id, input.userId)).limit(1);
    if (!user?.emailVerified) {
      throw new ForbiddenException({
        error: "EMAIL_NOT_VERIFIED",
        message: "You must verify your email before posting reviews",
      });
    }

    await this.businessService.requireActive(input.businessId);

    const [ownership] = await this.db
      .select({ id: businessClaims.id })
      .from(businessClaims)
      .where(
        and(
          eq(businessClaims.userId, input.userId),
          eq(businessClaims.businessId, input.businessId),
          eq(businessClaims.status, "APPROVED"),
        ),
      )
      .limit(1);
    if (ownership) {
      throw new ForbiddenException({
        error: "CANNOT_REVIEW_OWN_BUSINESS",
        message: "You cannot review a business you own",
      });
    }

    try {
      return await this.db.transaction(async (tx) => {
        const [review] = await tx
          .insert(reviews)
          .values({
            userId: input.userId,
            businessId: input.businessId,
            rating: input.rating,
            text: input.text,
            imageUrl: input.imageUrl,
          })
          .returning();

        await this.businessService.recomputeRating(input.businessId, tx);
        return review;
      });
    } catch (err) {
      if (err instanceof Error && err.message.includes("review_user_business_unique")) {
        throw new ConflictException({
          error: "REVIEW_ALREADY_EXISTS",
          message: "You have already reviewed this business",
        });
      }
      throw err;
    }
  }

  async listByBusiness(
    businessId: string,
    options: { limit?: number; offset?: number; includeHidden?: boolean } = {},
  ) {
    const limit = Math.min(options.limit ?? 20, 100);
    const offset = options.offset ?? 0;
    const results = await this.db.query.reviews.findMany({
      where: options.includeHidden
        ? eq(reviews.businessId, businessId)
        : and(eq(reviews.businessId, businessId), eq(reviews.status, "ACTIVE")),
      orderBy: desc(reviews.createdAt),
      limit,
      offset,
      with: {
        user: { columns: { id: true, name: true, profilePictureUrl: true } },
        response: true,
      },
    });
    if (options.includeHidden) return results;
    return results.map((review) =>
      review.response?.status === "HIDDEN" ? { ...review, response: null } : review,
    );
  }

  async countByBusiness(businessId: string, options: { includeHidden?: boolean } = {}) {
    const [{ count }] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(reviews)
      .where(
        options.includeHidden
          ? eq(reviews.businessId, businessId)
          : and(eq(reviews.businessId, businessId), eq(reviews.status, "ACTIVE")),
      );
    return count;
  }

  async getResponseStats(businessId: string) {
    const [{ totalReviews, respondedReviews }] = await this.db
      .select({
        totalReviews: sql<number>`count(*)::int`,
        respondedReviews: sql<number>`count(${businessOwnerResponses.id}) filter (where ${businessOwnerResponses.status} = 'ACTIVE')::int`,
      })
      .from(reviews)
      .leftJoin(businessOwnerResponses, eq(businessOwnerResponses.reviewId, reviews.id))
      .where(and(eq(reviews.businessId, businessId), eq(reviews.status, "ACTIVE")));

    return {
      totalReviews,
      respondedReviews,
      responseRate: totalReviews === 0 ? 0 : Math.round((respondedReviews / totalReviews) * 100) / 100,
    };
  }

  async hide(reviewId: string, adminId: string, reason: string) {
    const [review] = await this.db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
    if (!review) {
      throw new NotFoundException({ error: "REVIEW_NOT_FOUND", message: "Review does not exist" });
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(reviews)
        .set({ status: "HIDDEN", hiddenBy: adminId, hiddenAt: new Date() })
        .where(eq(reviews.id, reviewId));

      await this.businessService.recomputeRating(review.businessId, tx);
    });

    await this.audit.record({
      actorId: adminId,
      action: "REVIEW_HIDDEN",
      targetType: "REVIEW",
      targetId: reviewId,
      details: { reason, businessId: review.businessId },
    });
  }

  async hideResponse(responseId: string, adminId: string, reason: string) {
    const [response] = await this.db
      .select()
      .from(businessOwnerResponses)
      .where(eq(businessOwnerResponses.id, responseId))
      .limit(1);
    if (!response) {
      throw new NotFoundException({ error: "RESPONSE_NOT_FOUND", message: "Response does not exist" });
    }

    await this.db
      .update(businessOwnerResponses)
      .set({ status: "HIDDEN", hiddenBy: adminId, hiddenAt: new Date() })
      .where(eq(businessOwnerResponses.id, responseId));

    await this.audit.record({
      actorId: adminId,
      action: "RESPONSE_HIDDEN",
      targetType: "REVIEW",
      targetId: response.reviewId,
      details: { reason, responseId },
    });
  }

  async respond(reviewId: string, userId: string, text: string) {
    const [review] = await this.db
      .select({ id: reviews.id, businessId: reviews.businessId })
      .from(reviews)
      .where(eq(reviews.id, reviewId))
      .limit(1);
    if (!review) {
      throw new NotFoundException({ error: "REVIEW_NOT_FOUND", message: "Review does not exist" });
    }

    const [ownership] = await this.db
      .select({ id: businessClaims.id })
      .from(businessClaims)
      .where(
        and(
          eq(businessClaims.userId, userId),
          eq(businessClaims.businessId, review.businessId),
          eq(businessClaims.status, "APPROVED"),
        ),
      )
      .limit(1);
    if (!ownership) {
      throw new ForbiddenException({
        error: "NOT_BUSINESS_OWNER",
        message: "You do not own the business this review is for",
      });
    }

    const [existing] = await this.db
      .select()
      .from(businessOwnerResponses)
      .where(eq(businessOwnerResponses.reviewId, reviewId))
      .limit(1);

    if (existing) {
      const [updated] = await this.db
        .update(businessOwnerResponses)
        .set({ text })
        .where(eq(businessOwnerResponses.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await this.db
      .insert(businessOwnerResponses)
      .values({ reviewId, userId, text })
      .returning();
    return created;
  }
}
