import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, sql } from "drizzle-orm";
import { randomInt } from "crypto";
import { DATABASE, Database } from "../../database/database.module";
import { otpVerifications } from "../../database/schema/user";
import { OTP_CONFIG } from "./auth.constants";

@Injectable()
export class OtpService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async createOtp(email: string): Promise<string> {
    const windowStart = new Date(Date.now() - OTP_CONFIG.REQUEST_WINDOW_MS);
    const recentRequests = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(otpVerifications)
      .where(and(eq(otpVerifications.email, email), gt(otpVerifications.createdAt, windowStart)));

    if ((recentRequests[0]?.count ?? 0) >= OTP_CONFIG.REQUESTS_PER_WINDOW) {
      throw new BadRequestException({
        error: "OTP_RATE_LIMIT",
        message: `Too many OTP requests. Try again in 15 minutes.`,
      });
    }

    await this.db
      .update(otpVerifications)
      .set({ status: "EXPIRED" })
      .where(and(eq(otpVerifications.email, email), eq(otpVerifications.status, "ACTIVE")));

    const code = String(randomInt(0, 10 ** OTP_CONFIG.CODE_LENGTH)).padStart(OTP_CONFIG.CODE_LENGTH, "0");
    const expiresAt = new Date(Date.now() + OTP_CONFIG.LIFETIME_MS);

    await this.db.insert(otpVerifications).values({ email, code, expiresAt, status: "ACTIVE" });

    return code;
  }

  async verifyOtp(email: string, code: string): Promise<void> {
    const [record] = await this.db
      .select()
      .from(otpVerifications)
      .where(and(eq(otpVerifications.email, email), eq(otpVerifications.status, "ACTIVE")))
      .limit(1);

    if (!record) {
      throw new BadRequestException({ error: "INVALID_OTP", message: "No active OTP found for this email" });
    }

    if (record.expiresAt < new Date()) {
      await this.db
        .update(otpVerifications)
        .set({ status: "EXPIRED" })
        .where(eq(otpVerifications.id, record.id));
      throw new BadRequestException({ error: "OTP_EXPIRED", message: "OTP has expired" });
    }

    if (record.attempts >= OTP_CONFIG.MAX_ATTEMPTS) {
      throw new BadRequestException({
        error: "OTP_MAX_ATTEMPTS",
        message: "Too many failed attempts. Request a new OTP.",
      });
    }

    if (record.code !== code) {
      await this.db
        .update(otpVerifications)
        .set({ attempts: record.attempts + 1 })
        .where(eq(otpVerifications.id, record.id));
      throw new BadRequestException({ error: "INVALID_OTP", message: "Incorrect code" });
    }

    await this.db
      .update(otpVerifications)
      .set({ status: "USED" })
      .where(eq(otpVerifications.id, record.id));
  }
}
