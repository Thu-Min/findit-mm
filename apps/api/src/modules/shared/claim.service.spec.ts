import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { ClaimService } from "./claim.service";
import { BusinessService } from "./business.service";
import { AuditLogService } from "./audit-log.service";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb, QueuedDbError } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

const NOW = new Date("2026-06-10T10:00:00.000Z");

describe("ClaimService", () => {
  let db: MockDb;
  let audit: { record: jest.Mock };
  let businessService: { requireActive: jest.Mock };
  let service: ClaimService;

  const input = {
    userId: "user-1",
    businessId: "biz-1",
    evidenceText: "I own this business, here is proof",
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    db = createMockDb();
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    businessService = { requireActive: jest.fn().mockResolvedValue({ id: "biz-1" }) };
    service = new ClaimService(
      db as unknown as Database,
      audit as unknown as AuditLogService,
      businessService as unknown as BusinessService,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("create", () => {
    it("propagates 404 BUSINESS_NOT_FOUND from requireActive", async () => {
      businessService.requireActive.mockRejectedValue(
        new NotFoundException({ error: "BUSINESS_NOT_FOUND", message: "missing" }),
      );
      await expectHttpError(service.create(input), NotFoundException, "BUSINESS_NOT_FOUND");
    });

    it("propagates BUSINESS_SUSPENDED from requireActive", async () => {
      businessService.requireActive.mockRejectedValue(
        new BadRequestException({ error: "BUSINESS_SUSPENDED", message: "suspended" }),
      );
      await expectHttpError(service.create(input), BadRequestException, "BUSINESS_SUSPENDED");
    });

    it("rejects with 409 CLAIM_ALREADY_EXISTS when an active claim exists (pre-check)", async () => {
      db.queueSelect([{ id: "claim-existing", status: "PENDING" }]);

      const err = await expectHttpError(
        service.create(input),
        ConflictException,
        "CLAIM_ALREADY_EXISTS",
      );
      expect(err.getStatus()).toBe(409);
      expect(db.opCalls("insert")).toHaveLength(0);
    });

    it("maps the partial-unique-index violation to 409 CLAIM_ALREADY_EXISTS (race path)", async () => {
      db.queueSelect([]); // pre-check passes
      db.queueInsert(
        new QueuedDbError(
          new Error(
            'duplicate key value violates unique constraint "business_claims_active_business_unique"',
          ),
        ),
      );

      await expectHttpError(service.create(input), ConflictException, "CLAIM_ALREADY_EXISTS");
    });

    it("re-throws unrelated insert errors", async () => {
      db.queueSelect([]);
      db.queueInsert(new QueuedDbError(new Error("disk full")));
      await expect(service.create(input)).rejects.toThrow("disk full");
    });

    it("creates a claim with the submitted evidence", async () => {
      db.queueSelect([]);
      const created = { id: "claim-1", ...input, status: "PENDING" };
      db.queueInsert([created]);

      await expect(service.create(input)).resolves.toEqual(created);
      const [insert] = db.opCalls("insert");
      expect(db.valuesArg(insert)).toMatchObject({
        userId: "user-1",
        businessId: "biz-1",
        evidenceText: input.evidenceText,
      });
    });
  });

  describe("resolve", () => {
    const pendingClaim = {
      id: "claim-1",
      userId: "user-1",
      businessId: "biz-1",
      status: "PENDING",
    };

    it("404s when the claim does not exist", async () => {
      db.queueSelect([]);
      await expectHttpError(
        service.resolve("missing", "admin-1", "APPROVED"),
        NotFoundException,
        "CLAIM_NOT_FOUND",
      );
    });

    it("rejects re-resolving a non-pending claim (CLAIM_NOT_PENDING)", async () => {
      db.queueSelect([{ ...pendingClaim, status: "APPROVED" }]);
      await expectHttpError(
        service.resolve("claim-1", "admin-1", "REJECTED", "nope"),
        BadRequestException,
        "CLAIM_NOT_PENDING",
      );
    });

    it("requires a rejection reason when rejecting", async () => {
      db.queueSelect([pendingClaim]);
      await expectHttpError(
        service.resolve("claim-1", "admin-1", "REJECTED"),
        BadRequestException,
        "REJECTION_REASON_REQUIRED",
      );
      expect(audit.record).not.toHaveBeenCalled();
    });

    it("approves a claim and writes a CLAIM_APPROVED audit entry", async () => {
      db.queueSelect([pendingClaim]);

      await service.resolve("claim-1", "admin-1", "APPROVED");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toMatchObject({
        status: "APPROVED",
        reviewedBy: "admin-1",
        reviewedAt: NOW,
        rejectionReason: null,
      });
      expect(audit.record).toHaveBeenCalledWith({
        actorId: "admin-1",
        action: "CLAIM_APPROVED",
        targetType: "CLAIM",
        targetId: "claim-1",
        details: { businessId: "biz-1", userId: "user-1" },
      });
    });

    it("rejects a claim with a reason and writes a CLAIM_REJECTED audit entry", async () => {
      db.queueSelect([pendingClaim]);

      await service.resolve("claim-1", "admin-1", "REJECTED", "insufficient evidence");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toMatchObject({
        status: "REJECTED",
        rejectionReason: "insufficient evidence",
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CLAIM_REJECTED",
          details: expect.objectContaining({ rejectionReason: "insufficient evidence" }),
        }),
      );
    });
  });
});
