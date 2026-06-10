import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { users } from "./schema/user";
import { cities, townships } from "./schema/location";
import { categories, services } from "./schema/catalog";
import { businesses, businessCategories, businessServices } from "./schema/business";
import { reviews } from "./schema/review";

// Deterministic PRNG (mulberry32). Fixed seed — never derived from the clock —
// so every run generates the exact same dataset.
const PRNG_SEED = 1968;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickInt(rng: () => number, bound: number): number {
  return Math.floor(rng() * bound);
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[pickInt(rng, items.length)];
}

function shuffled<T>(rng: () => number, items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = pickInt(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function mustGet<K, V>(map: Map<K, V>, key: K, label: string): V {
  const value = map.get(key);
  if (value === undefined) {
    throw new Error(`Seed lookup failed for ${label}: ${String(key)}`);
  }
  return value;
}

const TOWNSHIPS_BY_CITY: Record<string, string[]> = {
  Yangon: [
    "Hlaing",
    "Kamayut",
    "Sanchaung",
    "Bahan",
    "Tamwe",
    "Mayangone",
    "Insein",
    "Thingangyun",
    "South Okkalapa",
    "Botataung",
    "Pazundaung",
    "Dagon",
  ],
  Mandalay: ["Chanayethazan", "Mahaaungmye", "Pyigyidagun", "Aungmyethazan"],
};

const STREETS_BY_CITY: Record<string, string[]> = {
  Yangon: [
    "Pyay Road",
    "Insein Road",
    "Kabar Aye Pagoda Road",
    "U Wisara Road",
    "Bogyoke Aung San Road",
    "Anawrahta Road",
    "Maha Bandula Road",
    "Baho Road",
    "Waizayantar Road",
    "Parami Road",
    "Strand Road",
    "Thanthumar Road",
  ],
  Mandalay: ["78th Street", "35th Street", "62nd Street", "19th Street", "26th (B) Road", "73rd Street"],
};

interface CategorySeed {
  name: string;
  services: string[];
  nameSuffixes: string[];
  description: string;
}

const CATEGORY_SEEDS: CategorySeed[] = [
  {
    name: "Restaurant",
    services: ["Dine-In", "Takeaway", "Home Delivery", "Catering"],
    nameSuffixes: ["Tea House", "Restaurant", "BBQ House", "Noodle House", "Curry House", "Food Garden"],
    description: "Family-run restaurant serving Myanmar and Asian favorites in {township}.",
  },
  {
    name: "Beauty & Spa",
    services: ["Haircut", "Hair Coloring", "Facial Treatment", "Thai Massage"],
    nameSuffixes: ["Beauty Salon", "Spa & Wellness", "Beauty Lounge", "Hair Studio"],
    description: "Beauty and relaxation services with experienced staff in the heart of {township}.",
  },
  {
    name: "Auto Services",
    services: ["Oil Change", "Engine Repair", "Tire Replacement", "Car Wash"],
    nameSuffixes: ["Auto Garage", "Car Care Center", "Motor Workshop", "Auto Services"],
    description: "Trusted auto workshop handling repairs and maintenance for all makes in {township}.",
  },
  {
    name: "Health & Clinics",
    services: ["General Checkup", "Dental", "Vaccination", "Lab Tests"],
    nameSuffixes: ["Clinic", "Family Clinic", "Medical Center", "Dental Clinic"],
    description: "Neighborhood clinic providing affordable healthcare for families in {township}.",
  },
  {
    name: "Education",
    services: ["Language Classes", "Computer Training", "Private Tutoring"],
    nameSuffixes: ["Learning Center", "Education Center", "Language Academy", "Tutoring Center"],
    description: "Learning center helping students of all ages reach their goals in {township}.",
  },
  {
    name: "Home Services",
    services: ["Plumbing", "Electrical Wiring", "Air-Con Servicing", "House Cleaning"],
    nameSuffixes: ["Home Services", "Maintenance Services", "Cleaning Services", "Repair Team"],
    description: "Reliable home maintenance team serving households across {township}.",
  },
  {
    name: "Electronics Repair",
    services: ["Screen Repair", "Battery Replacement", "Water Damage Repair", "Software Installation"],
    nameSuffixes: ["Mobile Care", "Electronics Repair", "Phone Service Center", "Gadget Clinic"],
    description: "Fast and affordable repairs for phones and gadgets in {township}.",
  },
  {
    name: "Fitness",
    services: ["Gym Membership", "Personal Training", "Yoga Classes"],
    nameSuffixes: ["Fitness Center", "Gym", "Yoga Studio", "Training Club"],
    description: "Modern fitness facility with friendly trainers in {township}.",
  },
  {
    name: "Pets",
    services: ["Pet Grooming", "Veterinary Care", "Pet Boarding"],
    nameSuffixes: ["Pet Care", "Pet Clinic", "Pet Shop & Grooming", "Animal Care Center"],
    description: "Caring services for your furry friends in {township}.",
  },
  {
    name: "Tailoring",
    services: ["Custom Tailoring", "Alterations", "Longyi Sewing"],
    nameSuffixes: ["Tailoring", "Fashion Tailor", "Sewing House", "Dressmaker"],
    description: "Custom tailoring and alterations with attention to detail in {township}.",
  },
];

const NAME_PREFIXES = [
  "Shwe",
  "Golden",
  "Royal",
  "Yadanar",
  "Mingalar",
  "Thiri",
  "Pearl",
  "Aung",
  "Mya",
  "Sein",
  "Padauk",
  "Inya",
  "Kandawgyi",
  "Bagan",
  "Irrawaddy",
  "Mandalar",
  "Zabu",
  "Hintha",
  "Taw Win",
  "Moe Kaung",
  "Shwe Lin Ban",
  "Thuwunna",
  "Ngwe Saung",
  "Golden Valley",
  "U Kyaw Win",
  "Daw Khin Mar",
  "Ko Zaw",
  "Ma Thandar",
];

const DEMO_USER_NAMES = [
  "Aung Aung",
  "Su Su Hlaing",
  "Kyaw Zin Thant",
  "Hnin Wai",
  "Thiha Soe",
  "Moe Moe Aye",
  "Zaw Lin Htut",
  "Khin Sandar Win",
  "Ye Yint Aung",
  "Nilar Win",
  "Htet Aung Shine",
  "May Thu Kyaw",
  "Sai Sai",
  "Nandar Hlaing",
  "Phyo Min Thein",
  "Ei Ei Phyu",
  "Min Khant Kyaw",
  "Yamin Thu",
  "Okkar Myint",
  "Cho Cho Zin",
];

const POSITIVE_REVIEW_TEXTS = [
  "Great service and friendly staff. Highly recommended.",
  "Very professional and good value for money.",
  "One of the best in the township. Will come back again.",
  "Quick, clean, and well organized. Impressed by the quality.",
  "Staff were helpful and the prices were fair.",
  "Excellent experience from start to finish.",
];

const NEUTRAL_REVIEW_TEXTS = [
  "Decent service but a bit crowded on weekends.",
  "Average experience. Nothing special but gets the job done.",
  "Okay quality for the price. Parking is difficult.",
  "Service was fine, though the waiting time was long.",
];

const NEGATIVE_REVIEW_TEXTS = [
  "Disappointed with the service. Staff seemed uninterested.",
  "Overpriced for what you get. Would not recommend.",
  "Had to wait too long and the result was not great.",
  "Quality has gone down recently. Hope they improve.",
];

const BUSINESS_COUNT_PER_PAIR = 1; // township × category pairs: 16 × 10 = 160 businesses
const SUSPENDED_BUSINESS_INDICES = new Set([7, 39, 71, 103, 135]);
const REVIEW_COUNT = 80;

interface GeneratedBusiness {
  name: string;
  description: string;
  email: string | null;
  phone: string;
  address: string;
  cityName: string;
  townshipName: string;
  status: "ACTIVE" | "SUSPENDED";
  isVerified: boolean;
  categoryNames: string[];
  serviceNames: string[];
}

function generatePhone(rng: () => number): string {
  const operatorDigit = pick(rng, ["2", "4", "5", "6", "7", "9"]);
  let digits = "";
  for (let i = 0; i < 8; i++) {
    digits += String(pickInt(rng, 10));
  }
  return `+95 9${operatorDigit}${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
}

function generateBusinesses(rng: () => number): GeneratedBusiness[] {
  const usedNames = new Set<string>();
  const generated: GeneratedBusiness[] = [];
  let index = 0;

  for (const [cityName, townshipNames] of Object.entries(TOWNSHIPS_BY_CITY)) {
    for (const townshipName of townshipNames) {
      for (const categorySeed of CATEGORY_SEEDS) {
        for (let n = 0; n < BUSINESS_COUNT_PER_PAIR; n++) {
          let name = `${pick(rng, NAME_PREFIXES)} ${pick(rng, categorySeed.nameSuffixes)}`;
          while (usedNames.has(name)) {
            name = `${pick(rng, NAME_PREFIXES)} ${pick(rng, categorySeed.nameSuffixes)}`;
          }
          usedNames.add(name);

          const categoryNames = [categorySeed.name];
          const extraRoll = rng();
          const extraCount = extraRoll < 0.07 ? 2 : extraRoll < 0.3 ? 1 : 0;
          while (categoryNames.length < 1 + extraCount) {
            const candidate = pick(rng, CATEGORY_SEEDS).name;
            if (!categoryNames.includes(candidate)) {
              categoryNames.push(candidate);
            }
          }

          const servicePool = CATEGORY_SEEDS.filter((c) => categoryNames.includes(c.name)).flatMap(
            (c) => c.services,
          );
          const serviceCount = 2 + pickInt(rng, Math.min(5, servicePool.length) - 1);
          const serviceNames = shuffled(rng, servicePool).slice(0, serviceCount);

          const street = pick(rng, STREETS_BY_CITY[cityName]);
          const houseNumber = 1 + pickInt(rng, 299);
          const phone = generatePhone(rng);
          const email = rng() < 0.6 ? `${slugify(name)}@gmail.com` : null;

          generated.push({
            name,
            description: categorySeed.description.replace("{township}", townshipName),
            email,
            phone,
            address: `No. ${houseNumber}, ${street}, ${townshipName} Township, ${cityName}`,
            cityName,
            townshipName,
            status: SUSPENDED_BUSINESS_INDICES.has(index) ? "SUSPENDED" : "ACTIVE",
            isVerified: rng() < 0.25,
            categoryNames,
            serviceNames,
          });
          index++;
        }
      }
    }
  }

  return generated;
}

interface GeneratedReview {
  userEmail: string;
  businessName: string;
  rating: number;
  text: string;
}

function generateReviews(rng: () => number, businessNames: string[]): GeneratedReview[] {
  const usedPairs = new Set<string>();
  const generated: GeneratedReview[] = [];

  while (generated.length < REVIEW_COUNT) {
    const userName = pick(rng, DEMO_USER_NAMES);
    const businessName = pick(rng, businessNames);
    const pairKey = `${userName}|${businessName}`;
    if (usedPairs.has(pairKey)) {
      continue;
    }
    usedPairs.add(pairKey);

    const ratingRoll = rng();
    const rating = ratingRoll < 0.4 ? 5 : ratingRoll < 0.72 ? 4 : ratingRoll < 0.88 ? 3 : ratingRoll < 0.96 ? 2 : 1;
    const textPool =
      rating >= 4 ? POSITIVE_REVIEW_TEXTS : rating === 3 ? NEUTRAL_REVIEW_TEXTS : NEGATIVE_REVIEW_TEXTS;

    generated.push({
      userEmail: `${slugify(userName)}@example.com`,
      businessName,
      rating,
      text: pick(rng, textPool),
    });
  }

  return generated;
}

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool);
  const rng = mulberry32(PRNG_SEED);

  console.log("Seeding database...");

  // First admin — created via seed per spec; idempotent on email.
  await db
    .insert(users)
    .values({
      name: "Admin",
      email: "admin@finditm.com",
      emailVerified: true,
      role: "ADMIN",
      isActive: true,
    })
    .onConflictDoNothing({ target: users.email });
  const [admin] = await db.select().from(users).where(eq(users.email, "admin@finditm.com"));
  console.log(`Created admin: ${admin.email}`);

  // Cities
  const cityNames = Object.keys(TOWNSHIPS_BY_CITY);
  await db
    .insert(cities)
    .values(cityNames.map((name) => ({ name })))
    .onConflictDoNothing({ target: cities.name });
  const cityRows = await db.select().from(cities);
  const cityIdByName = new Map(cityRows.map((c) => [c.name, c.id]));
  console.log(`Created cities: ${cityNames.join(", ")}`);

  // Townships
  const townshipValues = Object.entries(TOWNSHIPS_BY_CITY).flatMap(([cityName, names]) =>
    names.map((name) => ({ name, cityId: mustGet(cityIdByName, cityName, "city") })),
  );
  await db
    .insert(townships)
    .values(townshipValues)
    .onConflictDoNothing({ target: [townships.name, townships.cityId] });
  const townshipRows = await db.select().from(townships);
  const townshipIdByKey = new Map(townshipRows.map((t) => [`${t.cityId}|${t.name}`, t.id]));
  console.log(`Created ${townshipValues.length} townships`);

  // Categories
  await db
    .insert(categories)
    .values(CATEGORY_SEEDS.map((c) => ({ name: c.name })))
    .onConflictDoNothing({ target: categories.name });
  const categoryRows = await db.select().from(categories);
  const categoryIdByName = new Map(categoryRows.map((c) => [c.name, c.id]));
  console.log(`Created ${CATEGORY_SEEDS.length} categories`);

  // Services (admin-managed catalog)
  const serviceNames = CATEGORY_SEEDS.flatMap((c) => c.services);
  await db
    .insert(services)
    .values(serviceNames.map((name) => ({ name })))
    .onConflictDoNothing({ target: services.name });
  const serviceRows = await db.select().from(services);
  const serviceIdByName = new Map(serviceRows.map((s) => [s.name, s.id]));
  console.log(`Created ${serviceNames.length} services`);

  // Businesses — generated deterministically, inserted only when the name is new.
  const generatedBusinesses = generateBusinesses(rng);
  const existingBusinessRows = await db.select({ id: businesses.id, name: businesses.name }).from(businesses);
  const businessIdByName = new Map(existingBusinessRows.map((b) => [b.name, b.id]));
  const newBusinesses = generatedBusinesses.filter((b) => !businessIdByName.has(b.name));

  if (newBusinesses.length > 0) {
    const insertedBusinesses = await db
      .insert(businesses)
      .values(
        newBusinesses.map((b) => ({
          name: b.name,
          description: b.description,
          email: b.email,
          phone: b.phone,
          address: b.address,
          townshipId: mustGet(
            townshipIdByKey,
            `${mustGet(cityIdByName, b.cityName, "city")}|${b.townshipName}`,
            "township",
          ),
          status: b.status,
          isVerified: b.isVerified,
        })),
      )
      .returning({ id: businesses.id, name: businesses.name });
    for (const b of insertedBusinesses) {
      businessIdByName.set(b.name, b.id);
    }
  }
  console.log(`Created ${newBusinesses.length} businesses (${generatedBusinesses.length} total in dataset)`);

  // Business ↔ category / service junctions
  const categoryLinks = generatedBusinesses.flatMap((b) =>
    b.categoryNames.map((categoryName) => ({
      businessId: mustGet(businessIdByName, b.name, "business"),
      categoryId: mustGet(categoryIdByName, categoryName, "category"),
    })),
  );
  await db.insert(businessCategories).values(categoryLinks).onConflictDoNothing();
  console.log(`Created ${categoryLinks.length} business-category links`);

  const serviceLinks = generatedBusinesses.flatMap((b) =>
    b.serviceNames.map((serviceName) => ({
      businessId: mustGet(businessIdByName, b.name, "business"),
      serviceId: mustGet(serviceIdByName, serviceName, "service"),
    })),
  );
  await db.insert(businessServices).values(serviceLinks).onConflictDoNothing();
  console.log(`Created ${serviceLinks.length} business-service links`);

  // Demo users
  await db
    .insert(users)
    .values(
      DEMO_USER_NAMES.map((name) => ({
        name,
        email: `${slugify(name)}@example.com`,
        emailVerified: true,
        role: "USER" as const,
        isActive: true,
      })),
    )
    .onConflictDoNothing({ target: users.email });
  const userRows = await db.select({ id: users.id, email: users.email }).from(users);
  const userIdByEmail = new Map(userRows.map((u) => [u.email, u.id]));
  console.log(`Created ${DEMO_USER_NAMES.length} demo users`);

  // Reviews — unique per (user, business); idempotent on that natural key.
  const generatedReviews = generateReviews(
    rng,
    generatedBusinesses.map((b) => b.name),
  );
  await db
    .insert(reviews)
    .values(
      generatedReviews.map((r) => ({
        userId: mustGet(userIdByEmail, r.userEmail, "user"),
        businessId: mustGet(businessIdByName, r.businessName, "business"),
        rating: r.rating,
        text: r.text,
      })),
    )
    .onConflictDoNothing({ target: [reviews.userId, reviews.businessId] });
  console.log(`Created ${generatedReviews.length} reviews`);

  // Denormalized rating aggregates — computed from what is actually in the table.
  const ratingAggregates = await db
    .select({
      businessId: reviews.businessId,
      averageRating: sql<string>`round(avg(${reviews.rating}), 2)::text`,
      reviewCount: sql<number>`count(*)::int`,
    })
    .from(reviews)
    .where(eq(reviews.status, "ACTIVE"))
    .groupBy(reviews.businessId);
  for (const aggregate of ratingAggregates) {
    await db
      .update(businesses)
      .set({ averageRating: aggregate.averageRating, reviewCount: aggregate.reviewCount })
      .where(eq(businesses.id, aggregate.businessId));
  }
  console.log(`Updated rating aggregates for ${ratingAggregates.length} businesses`);

  console.log("Seed complete.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
