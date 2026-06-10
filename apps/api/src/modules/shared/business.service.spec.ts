import { BadRequestException, NotFoundException } from "@nestjs/common";
import { BusinessService } from "./business.service";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

describe("BusinessService", () => {
  let db: MockDb;
  let service: BusinessService;

  beforeEach(() => {
    db = createMockDb();
    service = new BusinessService(db as unknown as Database);
  });

  describe("findById / requireActive", () => {
    it("404s with BUSINESS_NOT_FOUND for an unknown id", async () => {
      db.queueFindFirst(undefined);
      await expectHttpError(service.findById("missing"), NotFoundException, "BUSINESS_NOT_FOUND");
    });

    it("requireActive rejects a SUSPENDED business with BUSINESS_SUSPENDED", async () => {
      db.queueFindFirst({ id: "biz-1", status: "SUSPENDED" });
      await expectHttpError(
        service.requireActive("biz-1"),
        BadRequestException,
        "BUSINESS_SUSPENDED",
      );
    });

    it("requireActive rejects a REMOVED business", async () => {
      db.queueFindFirst({ id: "biz-1", status: "REMOVED" });
      await expectHttpError(
        service.requireActive("biz-1"),
        BadRequestException,
        "BUSINESS_SUSPENDED",
      );
    });

    it("requireActive returns an ACTIVE business", async () => {
      const business = { id: "biz-1", status: "ACTIVE" };
      db.queueFindFirst(business);
      await expect(service.requireActive("biz-1")).resolves.toEqual(business);
    });
  });

  describe("search", () => {
    it("returns the real total from a count query, not the page length", async () => {
      db.queueFindMany([{ id: "biz-1" }]); // one page row
      db.queueSelect([{ count: 42 }]); // count(*) says 42

      const result = await service.search({ limit: 1 });

      expect(result.results).toHaveLength(1);
      expect(result.total).toBe(42);
    });

    it("short-circuits to an empty result when a category filter matches nothing", async () => {
      db.queueSelect([]); // businessCategories lookup -> no businesses

      const result = await service.search({ categoryId: "cat-none" });

      expect(result).toEqual({ results: [], total: 0 });
      expect(db.opCalls("findMany")).toHaveLength(0);
    });

    it("short-circuits when a city has no townships", async () => {
      db.queueSelect([]); // townships lookup
      const result = await service.search({ cityId: "city-none" });
      expect(result).toEqual({ results: [], total: 0 });
    });
  });

  describe("listForAdmin", () => {
    it("applies the status filter (where clause present)", async () => {
      db.queueFindMany([]);
      db.queueSelect([{ count: 0 }]);

      await service.listForAdmin({ status: "SUSPENDED" });

      const [invocation] = db.opCalls("findMany");
      expect((invocation.calls[0].args[0] as { where?: unknown }).where).toBeDefined();
    });

    it("lists everything (no where clause) when no filters are given", async () => {
      db.queueFindMany([]);
      db.queueSelect([{ count: 0 }]);

      await service.listForAdmin({});

      const [invocation] = db.opCalls("findMany");
      expect((invocation.calls[0].args[0] as { where?: unknown }).where).toBeUndefined();
    });

    it("returns the real total alongside the page", async () => {
      db.queueFindMany([{ id: "biz-1" }, { id: "biz-2" }]);
      db.queueSelect([{ count: 17 }]);

      const result = await service.listForAdmin({ status: "ACTIVE", limit: 2 });

      expect(result.results).toHaveLength(2);
      expect(result.total).toBe(17);
    });
  });

  describe("setVerified", () => {
    it("404s when the business does not exist", async () => {
      db.queueUpdate([]);
      await expectHttpError(
        service.setVerified("missing", true),
        NotFoundException,
        "BUSINESS_NOT_FOUND",
      );
    });

    it("toggles the verified flag and returns the updated row", async () => {
      const updated = { id: "biz-1", isVerified: true };
      db.queueUpdate([updated]);

      await expect(service.setVerified("biz-1", true)).resolves.toEqual(updated);
      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ isVerified: true });
    });
  });

  describe("create", () => {
    it("requires at least one category", async () => {
      await expectHttpError(
        service.create({ name: "B", address: "A", townshipId: "t1", categoryIds: [] }),
        BadRequestException,
        "VALIDATION_FAILED",
      );
      expect(db.transaction).not.toHaveBeenCalled();
    });
  });
});
