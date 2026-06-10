import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ReviewService } from "./review.service";
import { BusinessService } from "./business.service";
import { AuditLogService } from "./audit-log.service";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb, QueuedDbError } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

const NOW = new Date("2026-06-10T10:00:00.000Z");

describe("ReviewService", () => {
  let db: MockDb;
  let businessService: { requireActive: jest.Mock; recomputeRating: jest.Mock };
  let audit: { record: jest.Mock };
  let service: ReviewService;

  const input = {
    userId: "user-1",
    businessId: "biz-1",
    rating: 5,
    text: "Great place",
  };

  const verifiedUser = { id: "user-1", emailVerified: true };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    db = createMockDb();
    businessService = {
      requireActive: jest.fn().mockResolvedValue({ id: "biz-1", status: "ACTIVE" }),
      recomputeRating: jest.fn().mockResolvedValue(undefined),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new ReviewService(
      db as unknown as Database,
      businessService as unknown as BusinessService,
      audit as unknown as AuditLogService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("create", () => {
    it.each([0, 6, -1])("rejects out-of-bounds rating %p with INVALID_RATING", async (rating) => {
      await expectHttpError(
        service.create({ ...input, rating }),
        BadRequestException,
        "INVALID_RATING",
      );
    });

    it("rejects users without a verified email (EMAIL_NOT_VERIFIED)", async () => {
      db.queueSelect([{ id: "user-1", emailVerified: false }]);
      await expectHttpError(service.create(input), ForbiddenException, "EMAIL_NOT_VERIFIED");
    });

    it("rejects when the user does not exist", async () => {
      db.queueSelect([]);
      await expectHttpError(service.create(input), ForbiddenException, "EMAIL_NOT_VERIFIED");
    });

    it("requires the business to be ACTIVE (propagates requireActive failure)", async () => {
      db.queueSelect([verifiedUser]);
      businessService.requireActive.mockRejectedValue(
        new BadRequestException({ error: "BUSINESS_SUSPENDED", message: "suspended" }),
      );

      await expectHttpError(service.create(input), BadRequestException, "BUSINESS_SUSPENDED");
      expect(businessService.requireActive).toHaveBeenCalledWith("biz-1");
    });

    it("rejects an owner reviewing their own business (CANNOT_REVIEW_OWN_BUSINESS)", async () => {
      db.queueSelect([verifiedUser]);
      db.queueSelect([{ id: "claim-1" }]); // approved ownership claim exists

      await expectHttpError(service.create(input), ForbiddenException, "CANNOT_REVIEW_OWN_BUSINESS");
    });

    it("maps the unique-constraint violation to 409 REVIEW_ALREADY_EXISTS", async () => {
      db.queueSelect([verifiedUser]);
      db.queueSelect([]); // not an owner
      db.queueInsert(
        new QueuedDbError(
          new Error('duplicate key value violates unique constraint "review_user_business_unique"'),
        ),
      );

      const err = await expectHttpError(
        service.create(input),
        ConflictException,
        "REVIEW_ALREADY_EXISTS",
      );
      expect(err.getStatus()).toBe(409);
    });

    it("re-throws unrelated insert errors untouched", async () => {
      db.queueSelect([verifiedUser]);
      db.queueSelect([]);
      db.queueInsert(new QueuedDbError(new Error("connection reset")));

      await expect(service.create(input)).rejects.toThrow("connection reset");
    });

    it("inserts the review and recomputes the business rating in one transaction", async () => {
      db.queueSelect([verifiedUser]);
      db.queueSelect([]);
      const created = { id: "rev-1", ...input };
      db.queueInsert([created]);

      const result = await service.create(input);

      expect(result).toEqual(created);
      expect(db.transaction).toHaveBeenCalledTimes(1);
      expect(businessService.recomputeRating).toHaveBeenCalledWith("biz-1", db);
    });
  });

  describe("listByBusiness", () => {
    const rows = [
      { id: "rev-1", response: { id: "resp-1", status: "HIDDEN" } },
      { id: "rev-2", response: { id: "resp-2", status: "ACTIVE" } },
      { id: "rev-3", response: null },
    ];

    it("nulls out hidden owner responses in the public listing", async () => {
      db.queueFindMany(rows);
      const result = (await service.listByBusiness("biz-1")) as typeof rows;

      expect(result[0].response).toBeNull();
      expect(result[1].response).toEqual({ id: "resp-2", status: "ACTIVE" });
      expect(result[2].response).toBeNull();
    });

    it("returns raw rows (hidden responses included) with includeHidden", async () => {
      db.queueFindMany(rows);
      const result = await service.listByBusiness("biz-1", { includeHidden: true });
      expect(result).toEqual(rows);
    });

    it("caps the page size at 100", async () => {
      db.queueFindMany([]);
      await service.listByBusiness("biz-1", { limit: 5000 });
      const [invocation] = db.opCalls("findMany");
      expect((invocation.calls[0].args[0] as { limit: number }).limit).toBe(100);
    });
  });

  describe("getResponseStats", () => {
    it("computes the response rate", async () => {
      db.queueSelect([{ totalReviews: 4, respondedReviews: 2 }]);
      await expect(service.getResponseStats("biz-1")).resolves.toEqual({
        totalReviews: 4,
        respondedReviews: 2,
        responseRate: 0.5,
      });
    });

    it("rounds to two decimals", async () => {
      db.queueSelect([{ totalReviews: 3, respondedReviews: 1 }]);
      const stats = await service.getResponseStats("biz-1");
      expect(stats.responseRate).toBe(0.33);
    });

    it("returns 0 instead of dividing by zero when there are no reviews", async () => {
      db.queueSelect([{ totalReviews: 0, respondedReviews: 0 }]);
      const stats = await service.getResponseStats("biz-1");
      expect(stats.responseRate).toBe(0);
    });
  });

  describe("hide", () => {
    it("404s when the review does not exist", async () => {
      db.queueSelect([]);
      await expectHttpError(
        service.hide("missing", "admin-1", "spam"),
        NotFoundException,
        "REVIEW_NOT_FOUND",
      );
      expect(audit.record).not.toHaveBeenCalled();
    });

    it("soft-deletes with hiddenBy/hiddenAt, recomputes rating, and writes an audit entry", async () => {
      db.queueSelect([{ id: "rev-1", businessId: "biz-1" }]);

      await service.hide("rev-1", "admin-1", "spam");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({
        status: "HIDDEN",
        hiddenBy: "admin-1",
        hiddenAt: NOW,
      });
      expect(businessService.recomputeRating).toHaveBeenCalledWith("biz-1", db);
      expect(audit.record).toHaveBeenCalledWith({
        actorId: "admin-1",
        action: "REVIEW_HIDDEN",
        targetType: "REVIEW",
        targetId: "rev-1",
        details: { reason: "spam", businessId: "biz-1" },
      });
    });
  });

  describe("hideResponse", () => {
    it("404s with RESPONSE_NOT_FOUND when the response does not exist", async () => {
      db.queueSelect([]);
      await expectHttpError(
        service.hideResponse("missing", "admin-1", "abusive"),
        NotFoundException,
        "RESPONSE_NOT_FOUND",
      );
      expect(audit.record).not.toHaveBeenCalled();
    });

    it("hides the response and writes an audit entry", async () => {
      db.queueSelect([{ id: "resp-1", reviewId: "rev-1" }]);

      await service.hideResponse("resp-1", "admin-1", "abusive");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({
        status: "HIDDEN",
        hiddenBy: "admin-1",
        hiddenAt: NOW,
      });
      expect(audit.record).toHaveBeenCalledWith({
        actorId: "admin-1",
        action: "RESPONSE_HIDDEN",
        targetType: "REVIEW",
        targetId: "rev-1",
        details: { reason: "abusive", responseId: "resp-1" },
      });
    });
  });
});
