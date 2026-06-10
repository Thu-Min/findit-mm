import { BadRequestException } from "@nestjs/common";
import { OtpService } from "./otp.service";
import { OTP_CONFIG } from "./auth.constants";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

const NOW = new Date("2026-06-10T10:00:00.000Z");
const EMAIL = "person@example.com";

describe("OtpService", () => {
  let db: MockDb;
  let service: OtpService;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    db = createMockDb();
    service = new OtpService(db as unknown as Database);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("createOtp", () => {
    it("generates a 6-digit zero-padded code", async () => {
      db.queueSelect([{ count: 0 }]);
      const code = await service.createOtp(EMAIL);
      expect(code).toMatch(/^\d{6}$/);
    });

    it("stores the OTP with a 10-minute expiry and ACTIVE status", async () => {
      db.queueSelect([{ count: 0 }]);
      const code = await service.createOtp(EMAIL);

      const [insert] = db.opCalls("insert");
      const values = db.valuesArg(insert);
      expect(values.email).toBe(EMAIL);
      expect(values.code).toBe(code);
      expect(values.status).toBe("ACTIVE");
      expect(values.expiresAt).toEqual(new Date(NOW.getTime() + OTP_CONFIG.LIFETIME_MS));
      expect(OTP_CONFIG.LIFETIME_MS).toBe(10 * 60 * 1000);
    });

    it("expires any previously active OTP for the same email", async () => {
      db.queueSelect([{ count: 0 }]);
      await service.createOtp(EMAIL);

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ status: "EXPIRED" });
    });

    it("rejects the 4th request within 15 minutes with OTP_RATE_LIMIT", async () => {
      db.queueSelect([{ count: OTP_CONFIG.REQUESTS_PER_WINDOW }]);
      await expectHttpError(service.createOtp(EMAIL), BadRequestException, "OTP_RATE_LIMIT");
      expect(db.opCalls("insert")).toHaveLength(0);
    });

    it("allows the 3rd request within the window", async () => {
      db.queueSelect([{ count: OTP_CONFIG.REQUESTS_PER_WINDOW - 1 }]);
      await expect(service.createOtp(EMAIL)).resolves.toMatch(/^\d{6}$/);
    });
  });

  describe("verifyOtp", () => {
    const activeRecord = {
      id: "otp-1",
      email: EMAIL,
      code: "123456",
      status: "ACTIVE",
      attempts: 0,
      expiresAt: new Date(NOW.getTime() + 5 * 60 * 1000),
    };

    it("rejects when no active OTP exists with INVALID_OTP", async () => {
      db.queueSelect([]);
      await expectHttpError(service.verifyOtp(EMAIL, "123456"), BadRequestException, "INVALID_OTP");
    });

    it("rejects an expired OTP with OTP_EXPIRED and marks it EXPIRED", async () => {
      db.queueSelect([{ ...activeRecord, expiresAt: new Date(NOW.getTime() - 1000) }]);

      await expectHttpError(service.verifyOtp(EMAIL, "123456"), BadRequestException, "OTP_EXPIRED");
      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ status: "EXPIRED" });
    });

    it("freezes the OTP after 5 wrong attempts (OTP_MAX_ATTEMPTS), even with the right code", async () => {
      db.queueSelect([{ ...activeRecord, attempts: OTP_CONFIG.MAX_ATTEMPTS }]);

      await expectHttpError(
        service.verifyOtp(EMAIL, "123456"),
        BadRequestException,
        "OTP_MAX_ATTEMPTS",
      );
      expect(OTP_CONFIG.MAX_ATTEMPTS).toBe(5);
    });

    it("increments attempts and rejects a wrong code with INVALID_OTP", async () => {
      db.queueSelect([{ ...activeRecord, attempts: 3 }]);

      await expectHttpError(service.verifyOtp(EMAIL, "000000"), BadRequestException, "INVALID_OTP");
      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ attempts: 4 });
    });

    it("the 5th wrong guess brings attempts to the freeze threshold", async () => {
      db.queueSelect([{ ...activeRecord, attempts: 4 }]);

      await expectHttpError(service.verifyOtp(EMAIL, "000000"), BadRequestException, "INVALID_OTP");
      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ attempts: OTP_CONFIG.MAX_ATTEMPTS });
    });

    it("marks the OTP as USED on a correct code", async () => {
      db.queueSelect([activeRecord]);

      await expect(service.verifyOtp(EMAIL, "123456")).resolves.toBeUndefined();
      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ status: "USED" });
    });
  });
});
