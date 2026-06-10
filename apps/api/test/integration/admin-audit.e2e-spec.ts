import request from "supertest";
import { eq } from "drizzle-orm";
import { auditLogs } from "../../src/database/schema/audit";
import { reports } from "../../src/database/schema/report";
import { users } from "../../src/database/schema/user";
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
  uniqueEmail,
} from "../helpers/integration";

/**
 * Spec rule: "Every admin action creates AuditLog entry".
 */
integrationDescribe("Admin mutations write AuditLog rows", () => {
  let ctx: TestContext;
  const http = () => request(ctx.app.getHttpServer());

  let adminToken: string;
  let adminId: string;
  let userToken: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    await truncateAll(ctx.db);

    const admin = await seedAdmin(ctx.db);
    adminId = admin.id;
    adminToken = await signAccessToken(ctx.app, admin);

    const user = await seedUser(ctx.db);
    userToken = await signAccessToken(ctx.app, user);
  });

  afterAll(async () => {
    await closeTestApp(ctx);
  });

  async function auditRows(action: string) {
    return ctx.db.select().from(auditLogs).where(eq(auditLogs.action, action));
  }

  it("blocks non-admin users from admin routes with 403", async () => {
    const res = await http()
      .get("/api/admin/moderation/queue")
      .set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("FORBIDDEN");
  });

  it("blocks unauthenticated access to admin routes with 401", async () => {
    const res = await http().get("/api/admin/moderation/queue");
    expect(res.status).toBe(401);
  });

  it("verify business writes a BUSINESS_VERIFIED audit row", async () => {
    const { business } = await seedBusiness(ctx.db);

    const res = await http()
      .patch(`/api/admin/businesses/${business.id}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isVerified: true });
    expect(res.status).toBe(200);
    expect(res.body.isVerified).toBe(true);

    const rows = await auditRows("BUSINESS_VERIFIED");
    expect(rows).toHaveLength(1);
    expect(rows[0].actorId).toBe(adminId);
    expect(rows[0].targetType).toBe("BUSINESS");
    expect(rows[0].targetId).toBe(business.id);
  });

  it("un-verify writes a BUSINESS_UNVERIFIED audit row", async () => {
    const { business } = await seedBusiness(ctx.db);

    await http()
      .patch(`/api/admin/businesses/${business.id}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isVerified: false })
      .expect(200);

    const rows = await auditRows("BUSINESS_UNVERIFIED");
    expect(rows).toHaveLength(1);
    expect(rows[0].targetId).toBe(business.id);
  });

  it("verifying a nonexistent business 404s and writes no audit row", async () => {
    const before = (await ctx.db.select().from(auditLogs)).length;

    const res = await http()
      .patch("/api/admin/businesses/00000000-0000-4000-8000-000000000000/verify")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isVerified: true });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("BUSINESS_NOT_FOUND");

    const after = (await ctx.db.select().from(auditLogs)).length;
    expect(after).toBe(before);
  });

  it("resolving a report writes a REPORT_RESOLVED audit row", async () => {
    const reporter = await seedUser(ctx.db);
    const { business } = await seedBusiness(ctx.db);
    const [report] = await ctx.db
      .insert(reports)
      .values({
        userId: reporter.id,
        targetType: "BUSINESS",
        targetId: business.id,
        reason: "SPAM",
      })
      .returning();

    const res = await http()
      .post(`/api/admin/moderation/reports/${report.id}/resolve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "RESOLVED" });
    expect(res.status).toBe(201);

    const rows = await auditRows("REPORT_RESOLVED");
    expect(rows).toHaveLength(1);
    expect(rows[0].actorId).toBe(adminId);
    expect(rows[0].targetId).toBe(report.id);

    const [updated] = await ctx.db.select().from(reports).where(eq(reports.id, report.id));
    expect(updated.status).toBe("RESOLVED");
    expect(updated.resolvedAt).not.toBeNull();
  });

  it("inviting an admin writes an ADMIN_INVITED audit row", async () => {
    const email = uniqueEmail("invited");
    const res = await http()
      .post("/api/admin/admins/invite")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email, name: "New Admin" });
    expect(res.status).toBe(201);

    const rows = await auditRows("ADMIN_INVITED");
    expect(rows).toHaveLength(1);
    expect(rows[0].targetType).toBe("USER");

    const [invited] = await ctx.db.select().from(users).where(eq(users.email, email));
    expect(invited.role).toBe("ADMIN");
  });

  it("admin business listing honors the status filter and returns a real total", async () => {
    await seedBusiness(ctx.db, { name: "Suspended One", status: "SUSPENDED" });

    const res = await http()
      .get("/api/admin/businesses?status=SUSPENDED")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.results).toHaveLength(1);
    expect(res.body.results[0].status).toBe("SUSPENDED");
  });
});
