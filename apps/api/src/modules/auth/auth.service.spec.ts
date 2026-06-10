import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "./auth.service";
import { OtpService } from "./otp.service";
import { RefreshTokenService } from "./refresh-token.service";
import { EmailService } from "../email/email.service";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

describe("AuthService", () => {
  let db: MockDb;
  let service: AuthService;
  let otp: { createOtp: jest.Mock; verifyOtp: jest.Mock };
  let email: { sendOtpCode: jest.Mock };
  let refresh: { issue: jest.Mock; rotate: jest.Mock; revoke: jest.Mock; revokeAllForUser: jest.Mock };
  let jwt: { signAsync: jest.Mock };

  const activeUser = {
    id: "user-1",
    name: "Person",
    email: "person@example.com",
    profilePictureUrl: null,
    emailVerified: true,
    role: "USER" as const,
    isActive: true,
  };

  beforeEach(() => {
    db = createMockDb();
    otp = { createOtp: jest.fn(), verifyOtp: jest.fn() };
    email = { sendOtpCode: jest.fn() };
    refresh = {
      issue: jest.fn().mockResolvedValue({ id: "rt-1", userId: "user-1", token: "raw-refresh" }),
      rotate: jest.fn(),
      revoke: jest.fn(),
      revokeAllForUser: jest.fn(),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue("signed-access-token") };

    service = new AuthService(
      db as unknown as Database,
      { get: jest.fn().mockReturnValue("secret") } as unknown as ConfigService,
      jwt as unknown as JwtService,
      otp as unknown as OtpService,
      email as unknown as EmailService,
      refresh as unknown as RefreshTokenService,
    );
  });

  describe("requestOtp", () => {
    it("creates an OTP and emails the code", async () => {
      otp.createOtp.mockResolvedValue("123456");
      await service.requestOtp("person@example.com");
      expect(email.sendOtpCode).toHaveBeenCalledWith("person@example.com", "123456");
    });
  });

  describe("verifyOtp", () => {
    it("creates a new user with emailVerified=true on first login", async () => {
      otp.verifyOtp.mockResolvedValue(undefined);
      db.queueSelect([]); // no existing user
      db.queueInsert([{ ...activeUser, emailVerified: true }]);

      const result = await service.verifyOtp("person@example.com", "123456");

      const [insert] = db.opCalls("insert");
      expect(db.valuesArg(insert)).toMatchObject({
        email: "person@example.com",
        emailVerified: true,
        role: "USER",
      });
      expect(result.user.emailVerified).toBe(true);
      expect(result.accessToken).toBe("signed-access-token");
      expect(result.refreshToken).toBe("raw-refresh");
    });

    it("marks an existing unverified user as verified", async () => {
      otp.verifyOtp.mockResolvedValue(undefined);
      db.queueSelect([{ ...activeUser, emailVerified: false }]);
      db.queueUpdate([{ ...activeUser, emailVerified: true }]);

      const result = await service.verifyOtp("person@example.com", "123456");

      const [update] = db.opCalls("update");
      expect(db.setArg(update)).toEqual({ emailVerified: true });
      expect(result.user.emailVerified).toBe(true);
    });

    it("does not issue tokens when OTP verification fails", async () => {
      otp.verifyOtp.mockRejectedValue(new Error("INVALID_OTP"));
      await expect(service.verifyOtp("person@example.com", "000000")).rejects.toThrow();
      expect(refresh.issue).not.toHaveBeenCalled();
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });
  });

  describe("refreshTokens", () => {
    it("rejects an inactive user with a 401 UnauthorizedException (USER_INACTIVE), not a 500", async () => {
      refresh.rotate.mockResolvedValue({ id: "rt-2", userId: "user-1", token: "new-raw" });
      db.queueSelect([{ ...activeUser, isActive: false }]);

      const err = await expectHttpError(
        service.refreshTokens("presented"),
        UnauthorizedException,
        "USER_INACTIVE",
      );
      expect(err.getStatus()).toBe(401);
      // the freshly rotated token must be revoked again so it cannot be used
      expect(refresh.revoke).toHaveBeenCalledWith("new-raw");
    });

    it("rejects when the user no longer exists", async () => {
      refresh.rotate.mockResolvedValue({ id: "rt-2", userId: "ghost", token: "new-raw" });
      db.queueSelect([]);

      await expectHttpError(
        service.refreshTokens("presented"),
        UnauthorizedException,
        "USER_INACTIVE",
      );
      expect(refresh.revoke).toHaveBeenCalledWith("new-raw");
    });

    it("returns a new access/refresh pair for an active user", async () => {
      refresh.rotate.mockResolvedValue({ id: "rt-2", userId: "user-1", token: "new-raw" });
      db.queueSelect([activeUser]);

      const result = await service.refreshTokens("presented");

      expect(result.accessToken).toBe("signed-access-token");
      expect(result.refreshToken).toBe("new-raw");
      expect(result.user.id).toBe("user-1");
      expect(refresh.revoke).not.toHaveBeenCalled();
    });
  });

  describe("logout", () => {
    it("revokes the presented refresh token", async () => {
      await service.logout("some-refresh");
      expect(refresh.revoke).toHaveBeenCalledWith("some-refresh");
    });
  });
});
