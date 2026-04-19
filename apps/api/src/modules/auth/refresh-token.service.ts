import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { createHash, randomBytes } from "crypto";
import { DATABASE, Database } from "../../database/database.module";
import { refreshTokens } from "../../database/schema/auth";
import { JWT_CONFIG } from "./auth.constants";

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  token: string;
}

@Injectable()
export class RefreshTokenService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  private hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  async issue(userId: string): Promise<RefreshTokenRecord> {
    const token = randomBytes(64).toString("hex");
    const tokenHash = this.hash(token);
    const expiresAt = new Date(Date.now() + JWT_CONFIG.REFRESH_TOKEN_TTL_MS);

    const [record] = await this.db
      .insert(refreshTokens)
      .values({ userId, tokenHash, expiresAt })
      .returning();

    return { id: record.id, userId, token };
  }

  async rotate(presentedToken: string): Promise<RefreshTokenRecord> {
    const tokenHash = this.hash(presentedToken);

    const [record] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);

    if (!record) {
      throw new UnauthorizedException({ error: "TOKEN_INVALID", message: "Refresh token not recognized" });
    }

    if (record.revokedAt) {
      await this.revokeAllForUser(record.userId);
      throw new UnauthorizedException({
        error: "TOKEN_REUSE_DETECTED",
        message: "Refresh token reuse detected. All sessions have been revoked.",
      });
    }

    if (record.expiresAt < new Date()) {
      throw new UnauthorizedException({ error: "REFRESH_TOKEN_EXPIRED", message: "Refresh token has expired" });
    }

    const newToken = await this.issue(record.userId);

    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date(), replacedBy: newToken.id })
      .where(eq(refreshTokens.id, record.id));

    return newToken;
  }

  async revoke(token: string): Promise<void> {
    const tokenHash = this.hash(token);
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }
}
