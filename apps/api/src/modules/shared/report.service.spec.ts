import { BadRequestException, NotFoundException } from "@nestjs/common";
import { ReportService, CreateReportInput } from "./report.service";
import { AuditLogService } from "./audit-log.service";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

const NOW = new Date("2026-06-10T10:00:00.000Z");

describe("ReportService", () => {
  let db: MockDb;
  let audit: { record: jest.Mock };
  let service: ReportService;

  const input: CreateReportInput = {
    userId: "user-1",
    targetType: "REVIEW",
    targetId: "rev-1",
    reason: "SPAM",
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    db = createMockDb();
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new ReportService(db as unknown as Database, audit as unknown as AuditLogService);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("create", () => {
    it("rejects a second report of the same target within an hour (ALREADY_REPORTED)", async () => {
      db.queueSelect([{ count: 1 }]); // per-target count

      await expectHttpError(service.create(input), BadRequestException, "ALREADY_REPORTED");
      expect(db.opCalls("insert")).toHaveLength(0);
    });

    it("rejects the 11th report in an hour (REPORT_RATE_LIMIT)", async () => {
      db.queueSelect([{ count: 0 }]); // per-target
      db.queueSelect([{ count: 10 }]); // per-user

      await expectHttpError(service.create(input), BadRequestException, "REPORT_RATE_LIMIT");
      expect(db.opCalls("insert")).toHaveLength(0);
    });

    it("allows the 10th report in an hour", async () => {
      db.queueSelect([{ count: 0 }]);
      db.queueSelect([{ count: 9 }]);
      const created = { id: "rep-1", ...input, status: "PENDING" };
      db.queueInsert([created]);

      await expect(service.create(input)).resolves.toEqual(created);
    });

    it("stores the report fields", async () => {
      db.queueSelect([{ count: 0 }]);
      db.queueSelect([{ count: 0 }]);
      db.queueInsert([{ id: "rep-1" }]);

      await service.create({ ...input, description: "looks fake" });

      const [insert] = db.opCalls("insert");
      expect(db.valuesArg(insert)).toEqual({
        userId: "user-1",
        targetType: "REVIEW",
        targetId: "rev-1",
        reason: "SPAM",
        description: "looks fake",
      });
    });
  });

  describe("resolve", () => {
    const pendingReport = {
      id: "rep-1",
      targetType: "REVIEW",
      targetId: "rev-1",
      status: "PENDING",
    };

    it("404s when the report does not exist", async () => {
      db.queueSelect([]);
      await expectHttpError(
        service.resolve("missing", "admin-1", "RESOLVED"),
        NotFoundException,
        "REPORT_NOT_FOUND",
      );
      expect(audit.record).not.toHaveBeenCalled();
    });

    it("resolves the report and writes a REPORT_RESOLVED audit entry", async () => {
      db.queueSelect([pendingReport]);

      await service.resolve("rep-1", "admin-1", "RESOLVED");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({
        status: "RESOLVED",
        reviewedBy: "admin-1",
        reviewedAt: NOW,
        resolvedAt: NOW,
      });
      expect(audit.record).toHaveBeenCalledWith({
        actorId: "admin-1",
        action: "REPORT_RESOLVED",
        targetType: "REPORT",
        targetId: "rep-1",
        details: { targetType: "REVIEW", targetId: "rev-1" },
      });
    });

    it("dismisses without setting resolvedAt and audits REPORT_DISMISSED", async () => {
      db.queueSelect([pendingReport]);

      await service.resolve("rep-1", "admin-1", "DISMISSED");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toMatchObject({ status: "DISMISSED", resolvedAt: null });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: "REPORT_DISMISSED" }),
      );
    });
  });
});
