import request from "supertest";
import { eq } from "drizzle-orm";
import { otpVerifications, users } from "../../src/database/schema/user";
import { refreshTokens } from "../../src/database/schema/auth";
import {
  closeTestApp,
  createTestApp,
  integrationDescribe,
  TestContext,
  truncateAll,
  uniqueEmail,
} from "../helpers/integration";

integrationDescribe("Auth flow (OTP login, refresh rotation, reuse detection)", () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
    await truncateAll(ctx.db);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  const email = uniqueEmail("login");

  async function activeOtpCode(): Promise<string> {
    const [row] = await ctx.db
      .select()
      .from(otpVerifications)
      .where(eq(otpVerifications.email, email));
    expect(row).toBeDefined();
    return row.code;
  }

  let accessToken: string;
  let refreshToken: string;

  it("request-otp stores a 6-digit code with a 10-minute expiry", async () => {
    const res = await http().post("/api/auth/request-otp").send({ email });
    expect(res.status).toBe(200);

    const [row] = await ctx.db
      .select()
      .from(otpVerifications)
      .where(eq(otpVerifications.email, email));
    expect(row.code).toMatch(/^\d{6}$/);
    expect(row.status).toBe("ACTIVE");
    const lifetimeMs = row.expiresAt.getTime() - row.createdAt.getTime();
    expect(lifetimeMs).toBeGreaterThan(9.5 * 60 * 1000);
    expect(lifetimeMs).toBeLessThanOrEqual(10.5 * 60 * 1000);
  });

  it("rejects a wrong code with INVALID_OTP and increments attempts", async () => {
    const code = await activeOtpCode();
    const wrong = code === "000000" ? "111111" : "000000";

    const res = await http().post("/api/auth/verify-otp").send({ email, code: wrong });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("INVALID_OTP");

    const [row] = await ctx.db
      .select()
      .from(otpVerifications)
      .where(eq(otpVerifications.email, email));
    expect(row.attempts).toBe(1);
  });

  it("verifies the correct code, creates a verified user, and issues tokens", async () => {
    const code = await activeOtpCode();
    const res = await http().post("/api/auth/verify-otp").send({ email, code });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.email).toBe(email);
    expect(res.body.user.emailVerified).toBe(true);

    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;

    const [otpRow] = await ctx.db
      .select()
      .from(otpVerifications)
      .where(eq(otpVerifications.email, email));
    expect(otpRow.status).toBe("USED");

    const [user] = await ctx.db.select().from(users).where(eq(users.email, email));
    expect(user.emailVerified).toBe(true);
  });

  it("rejects reusing the already-used OTP", async () => {
    const code = await activeOtpCode();
    const res = await http().post("/api/auth/verify-otp").send({ email, code });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("INVALID_OTP");
  });

  it("the access token opens a protected endpoint; no/garbage token is rejected", async () => {
    const ok = await http().get("/api/user/profile").set("Authorization", `Bearer ${accessToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.email).toBe(email);

    const missing = await http().get("/api/user/profile");
    expect(missing.status).toBe(401);

    const garbage = await http().get("/api/user/profile").set("Authorization", "Bearer garbage");
    expect(garbage.status).toBe(401);
    expect(garbage.body.error).toBe("TOKEN_INVALID");
  });

  it("refresh rotates the token: old row gets revokedAt + replacedBy", async () => {
    const res = await http().post("/api/auth/refresh").send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.refreshToken).not.toBe(refreshToken);

    const rows = await ctx.db.select().from(refreshTokens);
    const revoked = rows.filter((r) => r.revokedAt !== null);
    expect(revoked).toHaveLength(1);
    expect(revoked[0].replacedBy).toBeTruthy();

    // keep both: the old one for the reuse test, the new one to prove family revocation
    const newRefreshToken: string = res.body.refreshToken;
    expect(newRefreshToken).toBeTruthy();
    latestRefreshToken = newRefreshToken;
  });

  let latestRefreshToken: string;

  it("reusing the revoked token trips reuse detection and revokes the whole family", async () => {
    const reuse = await http().post("/api/auth/refresh").send({ refreshToken });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error).toBe("TOKEN_REUSE_DETECTED");

    // every token for this user is now revoked, including the latest one
    const rows = await ctx.db.select().from(refreshTokens);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.every((r) => r.revokedAt !== null)).toBe(true);

    const followUp = await http().post("/api/auth/refresh").send({ refreshToken: latestRefreshToken });
    expect(followUp.status).toBe(401);
  });

  it("an unknown refresh token is rejected with TOKEN_INVALID", async () => {
    const res = await http().post("/api/auth/refresh").send({ refreshToken: "f".repeat(128) });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("TOKEN_INVALID");
  });

  it("throttles request-otp after 3 requests in 15 minutes from one IP", async () => {
    // request #1 happened in the first test; #2 and #3 stay within the limit
    const second = await http().post("/api/auth/request-otp").send({ email: uniqueEmail("rl1") });
    expect(second.status).toBe(200);
    const third = await http().post("/api/auth/request-otp").send({ email: uniqueEmail("rl2") });
    expect(third.status).toBe(200);

    const fourth = await http().post("/api/auth/request-otp").send({ email: uniqueEmail("rl3") });
    expect(fourth.status).toBe(429);
  });
});
