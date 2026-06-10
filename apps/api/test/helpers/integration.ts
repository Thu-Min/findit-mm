import { existsSync, readFileSync } from "fs";
import { randomUUID } from "crypto";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { JwtService } from "@nestjs/jwt";
import { sql } from "drizzle-orm";
import { AppModule } from "../../src/app.module";
import { GlobalExceptionFilter } from "../../src/common/filters/global-exception.filter";
import { DATABASE, Database } from "../../src/database/database.module";
import { users } from "../../src/database/schema/user";
import { cities, townships } from "../../src/database/schema/location";
import { categories } from "../../src/database/schema/catalog";
import { businesses, businessCategories } from "../../src/database/schema/business";
import { businessClaims } from "../../src/database/schema/claim";
import { SKIP_FLAG } from "../constants";

/** describe() that skips with a clear message when global-setup flagged Docker/db as unavailable. */
export function integrationDescribe(name: string, fn: () => void): void {
  if (existsSync(SKIP_FLAG)) {
    const reason = readFileSync(SKIP_FLAG, "utf8").trim();
    // eslint-disable-next-line jest/no-disabled-tests
    describe.skip(`${name} [SKIPPED: ${reason}]`, fn);
    return;
  }
  describe(name, fn);
}

export interface TestContext {
  app: INestApplication;
  db: Database;
}

export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: false });

  // Mirror src/main.ts so HTTP behavior matches production.
  app.setGlobalPrefix("api");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new GlobalExceptionFilter());

  await app.init();
  return { app, db: app.get(DATABASE) };
}

export async function closeTestApp(ctx: TestContext): Promise<void> {
  await ctx.app.close();
  const client = (ctx.db as unknown as { $client?: { end?: () => Promise<void> } }).$client;
  if (client?.end) await client.end();
}

/** Truncates every table in the public schema (migration bookkeeping lives in the `drizzle` schema). */
export async function truncateAll(db: Database): Promise<void> {
  await db.execute(sql`
    DO $$
    DECLARE r RECORD;
    BEGIN
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'TRUNCATE TABLE public.' || quote_ident(r.tablename) || ' RESTART IDENTITY CASCADE';
      END LOOP;
    END $$;
  `);
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@test.finditm.com`;
}

export async function seedUser(
  db: Database,
  overrides: Partial<typeof users.$inferInsert> = {},
): Promise<typeof users.$inferSelect> {
  const [user] = await db
    .insert(users)
    .values({
      name: overrides.name ?? "Test User",
      email: overrides.email ?? uniqueEmail("user"),
      emailVerified: overrides.emailVerified ?? true,
      role: overrides.role ?? "USER",
      isActive: overrides.isActive ?? true,
      ...overrides,
    })
    .returning();
  return user;
}

export async function seedAdmin(db: Database): Promise<typeof users.$inferSelect> {
  return seedUser(db, { role: "ADMIN", email: uniqueEmail("admin"), name: "Test Admin" });
}

export interface SeededBusiness {
  business: typeof businesses.$inferSelect;
  townshipId: string;
  cityId: string;
  categoryId: string;
}

export async function seedBusiness(
  db: Database,
  overrides: Partial<typeof businesses.$inferInsert> = {},
): Promise<SeededBusiness> {
  const suffix = randomUUID().slice(0, 8);
  const [city] = await db.insert(cities).values({ name: `Yangon-${suffix}` }).returning();
  const [township] = await db
    .insert(townships)
    .values({ name: `Township-${suffix}`, cityId: city.id })
    .returning();
  const [category] = await db.insert(categories).values({ name: `Category-${suffix}` }).returning();
  const [business] = await db
    .insert(businesses)
    .values({
      name: overrides.name ?? `Business-${suffix}`,
      address: overrides.address ?? "123 Test Street",
      townshipId: township.id,
      ...overrides,
    })
    .returning();
  await db.insert(businessCategories).values({ businessId: business.id, categoryId: category.id });
  return { business, townshipId: township.id, cityId: city.id, categoryId: category.id };
}

export async function seedApprovedClaim(
  db: Database,
  userId: string,
  businessId: string,
): Promise<typeof businessClaims.$inferSelect> {
  const [claim] = await db
    .insert(businessClaims)
    .values({
      userId,
      businessId,
      evidenceText: "Seeded approved claim for integration tests",
      status: "APPROVED",
    })
    .returning();
  return claim;
}

/** Signs a real access token with the app's JWT secret (avoids burning OTP rate limits). */
export async function signAccessToken(
  app: INestApplication,
  user: { id: string; role: "USER" | "ADMIN" },
): Promise<string> {
  const jwt = app.get(JwtService);
  return jwt.signAsync(
    { sub: user.id, role: user.role },
    { secret: process.env.JWT_SECRET, expiresIn: "15m" },
  );
}
