import { eq } from "drizzle-orm";
import { createDatabase, Database } from "../../src/database/connection";
import { reviews } from "../../src/database/schema/review";
import { businessClaims } from "../../src/database/schema/claim";
import { testDatabaseUrl } from "../constants";
import {
  integrationDescribe,
  seedBusiness,
  seedUser,
  SeededBusiness,
} from "../helpers/integration";

/**
 * Proves the database itself rejects integrity violations (spec section 5),
 * independent of any API-layer checks.
 */
integrationDescribe("Database constraints", () => {
  let db: Database;

  beforeAll(() => {
    db = createDatabase(testDatabaseUrl());
  });

  afterAll(async () => {
    const client = (db as unknown as { $client: { end: () => Promise<void> } }).$client;
    await client.end();
  });

  describe("one review per user per business (review_user_business_unique)", () => {
    let user: Awaited<ReturnType<typeof seedUser>>;
    let seeded: SeededBusiness;

    beforeAll(async () => {
      user = await seedUser(db as never);
      seeded = await seedBusiness(db as never);
    });

    it("rejects a second review by the same user for the same business", async () => {
      await db.insert(reviews).values({
        userId: user.id,
        businessId: seeded.business.id,
        rating: 5,
        text: "first review",
      });

      await expect(
        db.insert(reviews).values({
          userId: user.id,
          businessId: seeded.business.id,
          rating: 1,
          text: "second review",
        }),
      ).rejects.toThrow(/review_user_business_unique/);
    });

    it("allows a different user to review the same business", async () => {
      const other = await seedUser(db as never);
      await expect(
        db.insert(reviews).values({
          userId: other.id,
          businessId: seeded.business.id,
          rating: 4,
          text: "other user review",
        }),
      ).resolves.toBeDefined();
    });
  });

  describe("one active claim per business (partial unique index from migration 0002)", () => {
    let seeded: SeededBusiness;
    let claimantA: Awaited<ReturnType<typeof seedUser>>;
    let claimantB: Awaited<ReturnType<typeof seedUser>>;

    beforeAll(async () => {
      seeded = await seedBusiness(db as never);
      claimantA = await seedUser(db as never);
      claimantB = await seedUser(db as never);
    });

    it("rejects a second PENDING claim while one is PENDING", async () => {
      await db.insert(businessClaims).values({
        userId: claimantA.id,
        businessId: seeded.business.id,
        evidenceText: "claim A evidence",
        status: "PENDING",
      });

      await expect(
        db.insert(businessClaims).values({
          userId: claimantB.id,
          businessId: seeded.business.id,
          evidenceText: "claim B evidence",
          status: "PENDING",
        }),
      ).rejects.toThrow(/business_claims_active_business_unique/);
    });

    it("rejects a new claim while one is APPROVED", async () => {
      await db
        .update(businessClaims)
        .set({ status: "APPROVED" })
        .where(eq(businessClaims.businessId, seeded.business.id));

      await expect(
        db.insert(businessClaims).values({
          userId: claimantB.id,
          businessId: seeded.business.id,
          evidenceText: "claim B evidence again",
          status: "PENDING",
        }),
      ).rejects.toThrow(/business_claims_active_business_unique/);
    });

    it("allows a new claim once the previous one is REJECTED", async () => {
      await db
        .update(businessClaims)
        .set({ status: "REJECTED", rejectionReason: "test" })
        .where(eq(businessClaims.businessId, seeded.business.id));

      await expect(
        db.insert(businessClaims).values({
          userId: claimantB.id,
          businessId: seeded.business.id,
          evidenceText: "fresh claim after rejection",
          status: "PENDING",
        }),
      ).resolves.toBeDefined();
    });
  });
});
