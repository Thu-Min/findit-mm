import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { BusinessOwnershipGuard } from "./business-ownership.guard";
import type { Database } from "../database/database.module";
import { createMockDb, MockDb } from "../../test/helpers/drizzle-mock";
import { createExecutionContext, expectHttpError } from "../../test/helpers/unit";

describe("BusinessOwnershipGuard", () => {
  let db: MockDb;
  let reflector: { get: jest.Mock };
  let guard: BusinessOwnershipGuard;

  beforeEach(() => {
    db = createMockDb();
    reflector = { get: jest.fn().mockReturnValue(undefined) };
    guard = new BusinessOwnershipGuard(db as unknown as Database, reflector as unknown as Reflector);
  });

  function context(user?: { id: string; role: string }, params: Record<string, string> = {}) {
    return createExecutionContext({ user, params });
  }

  it("allows the owner (business exists + APPROVED claim)", async () => {
    db.queueSelect([{ id: "biz-1" }]); // business lookup
    db.queueSelect([{ id: "claim-1" }]); // approved claim lookup

    const result = await guard.canActivate(
      context({ id: "user-1", role: "USER" }, { businessId: "biz-1" }),
    );
    expect(result).toBe(true);
  });

  it("rejects a non-owner with 403 NOT_BUSINESS_OWNER", async () => {
    db.queueSelect([{ id: "biz-1" }]);
    db.queueSelect([]); // no approved claim

    await expectHttpError(
      guard.canActivate(context({ id: "intruder", role: "USER" }, { businessId: "biz-1" })),
      ForbiddenException,
      "NOT_BUSINESS_OWNER",
    );
  });

  it("rejects with PENDING/REJECTED claims treated as non-ownership (query filters APPROVED)", async () => {
    // The guard queries only APPROVED claims; an empty result means a pending or
    // rejected claim grants nothing.
    db.queueSelect([{ id: "biz-1" }]);
    db.queueSelect([]);

    await expectHttpError(
      guard.canActivate(context({ id: "claimant", role: "USER" }, { businessId: "biz-1" })),
      ForbiddenException,
      "NOT_BUSINESS_OWNER",
    );
  });

  it("returns 404 BUSINESS_NOT_FOUND when the business does not exist", async () => {
    db.queueSelect([]);

    await expectHttpError(
      guard.canActivate(context({ id: "user-1", role: "USER" }, { businessId: "missing" })),
      NotFoundException,
      "BUSINESS_NOT_FOUND",
    );
  });

  it("rejects when there is no authenticated user", async () => {
    await expectHttpError(
      guard.canActivate(context(undefined, { businessId: "biz-1" })),
      ForbiddenException,
      "UNAUTHORIZED",
    );
  });

  it("rejects when the route param is missing", async () => {
    await expectHttpError(
      guard.canActivate(context({ id: "user-1", role: "USER" }, {})),
      ForbiddenException,
      "BUSINESS_ID_MISSING",
    );
  });

  it("honors a custom param name set via the @BusinessOwnership decorator", async () => {
    reflector.get.mockReturnValue("id");
    db.queueSelect([{ id: "biz-1" }]);
    db.queueSelect([{ id: "claim-1" }]);

    const result = await guard.canActivate(
      context({ id: "user-1", role: "USER" }, { id: "biz-1" }),
    );
    expect(result).toBe(true);
  });
});
