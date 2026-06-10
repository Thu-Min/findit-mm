import request from "supertest";
import { eq } from "drizzle-orm";
import { auditLogs } from "../../src/database/schema/audit";
import { businesses } from "../../src/database/schema/business";
import { reviews } from "../../src/database/schema/review";
import {
  closeTestApp,
  createTestApp,
  integrationDescribe,
  seedAdmin,
  seedApprovedClaim,
  seedBusiness,
  seedUser,
  signAccessToken,
  TestContext,
  truncateAll,
} from "../helpers/integration";

/**
 * Journey 3 (spec section 10): user reports a review -> admin hides it ->
 * the review (and hidden owner responses) disappear from public payloads.
 */
integrationDescribe("Moderation flow: report -> hide -> hidden from public", () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());

  let reviewerToken: string;
  let secondReviewerToken: string;
  let ownerToken: string;
  let adminToken: string;
  let adminId: string;
  let businessId: string;
  let reviewId: string;
  let secondReviewId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    await truncateAll(ctx.db);

    const reviewer = await seedUser(ctx.db, { name: "Reviewer" });
    const secondReviewer = await seedUser(ctx.db, { name: "Second Reviewer" });
    const owner = await seedUser(ctx.db, { name: "Owner" });
    const admin = await seedAdmin(ctx.db);
    adminId = admin.id;

    reviewerToken = await signAccessToken(ctx.app, reviewer);
    secondReviewerToken = await signAccessToken(ctx.app, secondReviewer);
    ownerToken = await signAccessToken(ctx.app, owner);
    adminToken = await signAccessToken(ctx.app, admin);

    const seeded = await seedBusiness(ctx.db);
    businessId = seeded.business.id;
    await seedApprovedClaim(ctx.db, owner.id, businessId);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  it("an unverified user cannot post a review (EMAIL_NOT_VERIFIED)", async () => {
    const unverified = await seedUser(ctx.db, { emailVerified: false });
    const token = await signAccessToken(ctx.app, unverified);

    const res = await http()
      .post(`/api/user/businesses/${businessId}/review`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rating: 5, text: "should not land" });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("EMAIL_NOT_VERIFIED");
  });

  it("verified users post reviews and the denormalized rating updates", async () => {
    const first = await http()
      .post(`/api/user/businesses/${businessId}/review`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ rating: 1, text: "Terrible service" });
    expect(first.status).toBe(201);
    reviewId = first.body.id;

    const second = await http()
      .post(`/api/user/businesses/${businessId}/review`)
      .set("Authorization", `Bearer ${secondReviewerToken}`)
      .send({ rating: 5, text: "Actually great" });
    expect(second.status).toBe(201);
    secondReviewId = second.body.id;

    const [biz] = await ctx.db.select().from(businesses).where(eq(businesses.id, businessId));
    expect(biz.reviewCount).toBe(2);
    expect(Number(biz.averageRating)).toBe(3);
  });

  it("the same user cannot review the business twice (409 REVIEW_ALREADY_EXISTS)", async () => {
    const res = await http()
      .post(`/api/user/businesses/${businessId}/review`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ rating: 2, text: "changed my mind" });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe("REVIEW_ALREADY_EXISTS");
  });

  it("the owner responds to the negative review", async () => {
    const res = await http()
      .post(`/api/business/reviews/${reviewId}/respond`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ text: "Sorry to hear that, please come again." });
    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();

    const listing = await http()
      .get(`/api/user/businesses/${businessId}/reviews`)
      .set("Authorization", `Bearer ${reviewerToken}`);
    const target = listing.body.find((r: { id: string }) => r.id === reviewId);
    expect(target.response).not.toBeNull();
  });

  it("a user reports the review and it appears in the moderation queue", async () => {
    const report = await http()
      .post(`/api/user/reviews/${reviewId}/report`)
      .set("Authorization", `Bearer ${secondReviewerToken}`)
      .send({ reason: "INAPPROPRIATE", description: "abusive wording" });
    expect(report.status).toBe(201);

    const queue = await http()
      .get("/api/admin/moderation/queue")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(queue.status).toBe(200);
    expect(queue.body.pendingReports).toHaveLength(1);
    expect(queue.body.pendingReports[0].targetId).toBe(reviewId);
  });

  it("admin hides the review: soft-delete fields, audit row, rating recompute", async () => {
    const res = await http()
      .post(`/api/admin/moderation/reviews/${reviewId}/hide`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Confirmed abusive" });
    expect(res.status).toBe(201);

    const [hidden] = await ctx.db.select().from(reviews).where(eq(reviews.id, reviewId));
    expect(hidden.status).toBe("HIDDEN");
    expect(hidden.hiddenBy).toBe(adminId);
    expect(hidden.hiddenAt).not.toBeNull();

    const audit = await ctx.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "REVIEW_HIDDEN"));
    expect(audit).toHaveLength(1);
    expect(audit[0].targetId).toBe(reviewId);

    // the denormalized rating now reflects only the remaining ACTIVE review
    const [biz] = await ctx.db.select().from(businesses).where(eq(businesses.id, businessId));
    expect(biz.reviewCount).toBe(1);
    expect(Number(biz.averageRating)).toBe(5);
  });

  it("the hidden review disappears from public payloads but stays visible to admins", async () => {
    const publicListing = await http()
      .get(`/api/user/businesses/${businessId}/reviews`)
      .set("Authorization", `Bearer ${reviewerToken}`);
    expect(publicListing.status).toBe(200);
    const ids = publicListing.body.map((r: { id: string }) => r.id);
    expect(ids).not.toContain(reviewId);
    expect(ids).toContain(secondReviewId);

    const detail = await http()
      .get(`/api/user/businesses/${businessId}/detail`)
      .set("Authorization", `Bearer ${reviewerToken}`);
    const detailIds = detail.body.recentReviews.map((r: { id: string }) => r.id);
    expect(detailIds).not.toContain(reviewId);

    const adminListing = await http()
      .get(`/api/admin/businesses/${businessId}/reviews`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminListing.body.total).toBe(2);
    const hiddenRow = adminListing.body.results.find((r: { id: string }) => r.id === reviewId);
    expect(hiddenRow.status).toBe("HIDDEN");
  });

  it("admin hides an owner response: audit row written, response gone from public payloads", async () => {
    // owner responds to the still-visible second review
    const respond = await http()
      .post(`/api/business/reviews/${secondReviewId}/respond`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ text: "Thanks for the kind words!" });
    expect(respond.status).toBe(201);
    const visibleResponseId = respond.body.id;

    const hide = await http()
      .patch(`/api/admin/responses/${visibleResponseId}/hide`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Owner included a slur" });
    expect(hide.status).toBe(200);

    const audit = await ctx.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "RESPONSE_HIDDEN"));
    expect(audit).toHaveLength(1);

    const publicListing = await http()
      .get(`/api/user/businesses/${businessId}/reviews`)
      .set("Authorization", `Bearer ${reviewerToken}`);
    const target = publicListing.body.find((r: { id: string }) => r.id === secondReviewId);
    expect(target).toBeDefined();
    expect(target.response).toBeNull();
  });

  it("hiding a nonexistent response 404s with RESPONSE_NOT_FOUND", async () => {
    const res = await http()
      .patch("/api/admin/responses/00000000-0000-4000-8000-000000000000/hide")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "n/a" });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("RESPONSE_NOT_FOUND");
  });
});
