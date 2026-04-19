import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { users } from "./schema/user";
import { cities, townships } from "./schema/location";
import { categories, services } from "./schema/catalog";

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);

  console.log("Seeding database...");

  const [admin] = await db.insert(users).values({
    name: "Admin",
    email: "admin@finditm.com",
    emailVerified: true,
    role: "ADMIN",
    isActive: true,
  }).returning();
  console.log(`Created admin: ${admin.email}`);

  const [yangon] = await db.insert(cities).values({ name: "Yangon" }).returning();
  const [mandalay] = await db.insert(cities).values({ name: "Mandalay" }).returning();
  console.log("Created cities: Yangon, Mandalay");

  await db.insert(townships).values([
    { name: "Hlaing", cityId: yangon.id },
    { name: "Insein", cityId: yangon.id },
    { name: "Kamayut", cityId: yangon.id },
  ]);
  console.log("Created townships: Hlaing, Insein, Kamayut");

  await db.insert(categories).values([
    { name: "Mobile Repair" },
    { name: "Salon" },
    { name: "Clinic" },
    { name: "Restaurant" },
    { name: "Electronics" },
  ]);
  console.log("Created categories");

  await db.insert(services).values([
    { name: "Screen Repair" },
    { name: "Battery Replacement" },
    { name: "Haircut" },
    { name: "Hair Coloring" },
    { name: "Thai Massage" },
    { name: "Nail Art" },
    { name: "General Checkup" },
    { name: "Dental" },
  ]);
  console.log("Created services");

  console.log("Seed complete.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
