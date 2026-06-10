import { createHash } from "crypto";
import { UnauthorizedException } from "@nestjs/common";
import { RefreshTokenService } from "./refresh-token.service";
import { JWT_CONFIG } from "./auth.constants";
import type { Database } from "../../database/database.module";
import { createMockDb, MockDb } from "../../../test/helpers/drizzle-mock";
import { expectHttpError } from "../../../test/helpers/unit";

const NOW = new Date("2026-06-10T10:00:00.000Z");

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

describe("RefreshTokenService", () => {
  let db: MockDb;
  let service: RefreshTokenService;

  const storedToken = {
    id: "rt-old",
    userId: "user-1",
    tokenHash: "irrelevant",
    expiresAt: new Date(NOW.getTime() + 1000 * 60 * 60),
    revokedAt: null,
    replacedBy: null,
    createdAt: NOW,
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    db = createMockDb();
    service = new RefreshTokenService(db as unknown as Database);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("issue", () => {
    it("stores only a SHA-256 hash with a 30-day expiry and returns the raw token", async () => {
      db.queueInsert([{ id: "rt-1" }]);

      const result = await service.issue("user-1");

      expect(result.id).toBe("rt-1");
      expect(result.token).toMatch(/^[0-9a-f]{128}$/);

      const [insert] = db.opCalls("insert");
      const values = db.valuesArg(insert);
      expect(values.userId).toBe("user-1");
      expect(values.tokenHash).toBe(sha256(result.token));
      expect(values.tokenHash).not.toBe(result.token);
      expect(values.expiresAt).toEqual(new Date(NOW.getTime() + JWT_CONFIG.REFRESH_TOKEN_TTL_MS));
      expect(JWT_CONFIG.REFRESH_TOKEN_TTL_MS).toBe(30 * 24 * 60 * 60 * 1000);
    });
  });

  describe("rotate", () => {
    it("issues a new token and revokes the old one with replacedBy", async () => {
      db.queueSelect([storedToken]);
      db.queueInsert([{ id: "rt-new" }]);

      const result = await service.rotate("presented-token");

      expect(result.id).toBe("rt-new");
      expect(result.userId).toBe("user-1");

      const [revokeUpdate] = db.opCalls("update");
      const setArgs = db.setArg(revokeUpdate);
      expect(setArgs.replacedBy).toBe("rt-new");
      expect(setArgs.revokedAt).toEqual(NOW);
    });

    it("rejects an unknown token with TOKEN_INVALID", async () => {
      db.queueSelect([]);
      await expectHttpError(service.rotate("nope"), UnauthorizedException, "TOKEN_INVALID");
    });

    it("rejects an expired token with REFRESH_TOKEN_EXPIRED and issues nothing", async () => {
      db.queueSelect([{ ...storedToken, expiresAt: new Date(NOW.getTime() - 1000) }]);

      await expectHttpError(
        service.rotate("expired"),
        UnauthorizedException,
        "REFRESH_TOKEN_EXPIRED",
      );
      expect(db.opCalls("insert")).toHaveLength(0);
    });

    it("detects reuse of a revoked token and revokes the entire family", async () => {
      db.queueSelect([{ ...storedToken, revokedAt: new Date(NOW.getTime() - 5000) }]);

      await expectHttpError(
        service.rotate("stolen"),
        UnauthorizedException,
        "TOKEN_REUSE_DETECTED",
      );

      // revokeAllForUser must have run: an update setting revokedAt for the user.
      const updates = db.opCalls("update");
      expect(updates).toHaveLength(1);
      expect(db.setArg(updates[0]).revokedAt).toEqual(NOW);
      // and no replacement token was issued
      expect(db.opCalls("insert")).toHaveLength(0);
    });
  });

  describe("revoke", () => {
    it("sets revokedAt on the matching non-revoked token", async () => {
      await service.revoke("some-token");
      const [update] = db.opCalls("update");
      expect(db.setArg(update).revokedAt).toEqual(NOW);
    });
  });
});
