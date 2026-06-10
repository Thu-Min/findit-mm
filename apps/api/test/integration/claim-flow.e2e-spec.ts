import request from "supertest";
import { eq } from "drizzle-orm";
import { auditLogs } from "../../src/database/schema/audit";
import { businessClaims } from "../../src/database/schema/claim";
import {
  closeTestApp,
  createTestApp,
  integrationDescribe,
  seedAdmin,
  seedBusiness,
  seedUser,
  signAccessToken,
  TestContext,
  truncateAll,
} from "../helpers/integration";

/**
 * Journey 2 (spec section 10): business owner claims listing -> admin approves
 * -> ownership grants dashboard access.
 */
integrationDescribe("Claim flow: submit -> admin approves -> dashboard access", () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());

  let ownerToken: string;
  let rivalToken: string;
  let adminToken: string;
  let adminId: string;
  let businessId: string;
  let claimId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    await truncateAll(ctx.db);

    const owner = await seedUser(ctx.db, { name: "Owner" });
    const rival = await seedUser(ctx.db, { name: "Rival" });
    const admin = await seedAdmin(ctx.db);
    adminId = admin.id;

    ownerToken = await signAccessToken(ctx.app, owner);
    rivalToken = await signAccessToken(ctx.app, rival);
    adminToken = await signAccessToken(ctx.app, admin);

    const seeded = await seedBusiness(ctx.db);
    businessId = seeded.business.id;
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it("dashboard is forbidden before any claim (NOT_BUSINESS_OWNER)", async () => {
    const res = await http()
      .get(`/api/business/businesses/${businessId}/dashboard`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("NOT_BUSINESS_OWNER");
  });

  it("owner submits a claim (PENDING)", async () => {
    const res = await http()
      .post("/api/business/claims")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ businessId, evidenceText: "I am the owner, attached license." });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("PENDING");
    claimId = res.body.id;
  });

  it("a second claim for the same business is rejected with 409 CLAIM_ALREADY_EXISTS", async () => {
    const res = await http()
      .post("/api/business/claims")
      .set("Authorization", `Bearer ${rivalToken}`)
      .send({ businessId, evidenceText: "No, I am the real owner!" });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("CLAIM_ALREADY_EXISTS");
  });

  it("a pending claim still does not grant dashboard access", async () => {
    const res = await http()
      .get(`/api/business/businesses/${businessId}/dashboard`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(403);
  });

  it("only an admin can approve: regular user gets 403", async () => {
    const res = await http()
      .post(`/api/admin/moderation/claims/${claimId}/resolve`)
      .set("Authorization", `Bearer ${rivalToken}`)
      .send({ action: "APPROVED" });
    expect(res.status).toBe(403);
  });

  it("admin approves the claim and an audit row is written", async () => {
    const res = await http()
      .post(`/api/admin/moderation/claims/${claimId}/resolve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "APPROVED" });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true });

    const [claim] = await ctx.db
      .select()
      .from(businessClaims)
      .where(eq(businessClaims.id, claimId));
    expect(claim.status).toBe("APPROVED");
    expect(claim.reviewedBy).toBe(adminId);

    const rows = await ctx.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "CLAIM_APPROVED"));
    expect(rows).toHaveLength(1);
    expect(rows[0].targetId).toBe(claimId);
  });

  it("approving twice fails with CLAIM_NOT_PENDING", async () => {
    const res = await http()
      .post(`/api/admin/moderation/claims/${claimId}/resolve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "APPROVED" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("CLAIM_NOT_PENDING");
  });

  it("ownership now grants dashboard access with metrics", async () => {
    const res = await http()
      .get(`/api/business/businesses/${businessId}/dashboard`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.business.id).toBe(businessId);
    expect(res.body.metrics).toMatchObject({ totalReviews: 0, responseRate: 0 });
  });

  it("non-owners still cannot access the dashboard", async () => {
    const res = await http()
      .get(`/api/business/businesses/${businessId}/dashboard`)
      .set("Authorization", `Bearer ${rivalToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("NOT_BUSINESS_OWNER");
  });

  it("the new owner cannot review their own business", async () => {
    const res = await http()
      .post(`/api/user/businesses/${businessId}/review`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ rating: 5, text: "My own shop is amazing!" });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("CANNOT_REVIEW_OWN_BUSINESS");
  });
});
