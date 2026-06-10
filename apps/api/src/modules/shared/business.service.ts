import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { businesses, businessCategories, businessServices } from "../../database/schema/business";
import { townships } from "../../database/schema/location";
import { categories, services } from "../../database/schema/catalog";

export interface CreateBusinessInput {
  name: string;
  description?: string;
  email?: string;
  phone?: string;
  address: string;
  townshipId: string;
  categoryIds: string[];
  serviceIds?: string[];
}

export interface UpdateBusinessInput {
  name?: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  profilePictureUrl?: string;
  categoryIds?: string[];
  serviceIds?: string[];
}

export interface SearchBusinessesInput {
  cityId?: string;
  townshipId?: string;
  categoryId?: string;
  query?: string;
  limit?: number;
  offset?: number;
}

export interface ListBusinessesAdminInput extends SearchBusinessesInput {
  status?: "ACTIVE" | "SUSPENDED" | "REMOVED";
}

@Injectable()
export class BusinessService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findById(id: string) {
    const business = await this.db.query.businesses.findFirst({
      where: eq(businesses.id, id),
      with: {
        township: { with: { city: true } },
        businessCategories: { with: { category: true } },
        businessServices: { with: { service: true } },
      },
    });
    if (!business) {
      throw new NotFoundException({ error: "BUSINESS_NOT_FOUND", message: "Business does not exist" });
    }
    return business;
  }

  async requireActive(id: string) {
    const business = await this.findById(id);
    if (business.status !== "ACTIVE") {
      throw new BadRequestException({
        error: "BUSINESS_SUSPENDED",
        message: "This business is not currently active",
      });
    }
    return business;
  }

  private async buildFilterConditions(input: SearchBusinessesInput) {
    const conditions: SQL[] = [];
    if (input.townshipId) conditions.push(eq(businesses.townshipId, input.townshipId));
    if (input.query) {
      const like = `%${input.query}%`;
      conditions.push(
        or(ilike(businesses.name, like), ilike(businesses.description, like))!,
      );
    }

    if (input.categoryId) {
      const rows = await this.db
        .select({ businessId: businessCategories.businessId })
        .from(businessCategories)
        .where(eq(businessCategories.categoryId, input.categoryId));
      const businessIdsByCategory = rows.map((r) => r.businessId);
      if (businessIdsByCategory.length === 0) return null;
      conditions.push(inArray(businesses.id, businessIdsByCategory));
    }

    if (input.cityId && !input.townshipId) {
      const townshipRows = await this.db
        .select({ id: townships.id })
        .from(townships)
        .where(eq(townships.cityId, input.cityId));
      const townshipIds = townshipRows.map((t) => t.id);
      if (townshipIds.length === 0) return null;
      conditions.push(inArray(businesses.townshipId, townshipIds));
    }

    return conditions;
  }

  async search(input: SearchBusinessesInput) {
    const limit = Math.min(input.limit ?? 20, 100);
    const offset = input.offset ?? 0;

    const filterConditions = await this.buildFilterConditions(input);
    if (filterConditions === null) return { results: [], total: 0 };
    const conditions = [eq(businesses.status, "ACTIVE"), ...filterConditions];

    const [results, [{ count: total }]] = await Promise.all([
      this.db.query.businesses.findMany({
        where: and(...conditions),
        limit,
        offset,
        orderBy: desc(businesses.averageRating),
        with: {
          township: true,
          businessCategories: { with: { category: true } },
        },
      }),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(businesses)
        .where(and(...conditions)),
    ]);

    return { results, total };
  }

  async listForAdmin(input: ListBusinessesAdminInput) {
    const limit = Math.min(input.limit ?? 20, 100);
    const offset = input.offset ?? 0;

    const filterConditions = await this.buildFilterConditions(input);
    if (filterConditions === null) return { results: [], total: 0 };
    const conditions = [...filterConditions];
    if (input.status) conditions.push(eq(businesses.status, input.status));

    const [results, [{ count: total }]] = await Promise.all([
      this.db.query.businesses.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        limit,
        offset,
        orderBy: desc(businesses.createdAt),
        with: {
          township: { with: { city: true } },
          businessCategories: { with: { category: true } },
        },
      }),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(businesses)
        .where(conditions.length > 0 ? and(...conditions) : undefined),
    ]);

    return { results, total };
  }

  async create(input: CreateBusinessInput) {
    if (input.categoryIds.length === 0) {
      throw new BadRequestException({
        error: "VALIDATION_FAILED",
        message: "At least one category is required",
      });
    }

    return await this.db.transaction(async (tx) => {
      const [business] = await tx
        .insert(businesses)
        .values({
          name: input.name,
          description: input.description,
          email: input.email,
          phone: input.phone,
          address: input.address,
          townshipId: input.townshipId,
        })
        .returning();

      await tx
        .insert(businessCategories)
        .values(input.categoryIds.map((categoryId) => ({ businessId: business.id, categoryId })));

      if (input.serviceIds && input.serviceIds.length > 0) {
        await tx
          .insert(businessServices)
          .values(input.serviceIds.map((serviceId) => ({ businessId: business.id, serviceId })));
      }

      return business;
    });
  }

  async update(id: string, input: UpdateBusinessInput) {
    await this.findById(id);

    return await this.db.transaction(async (tx) => {
      const fields: Partial<typeof businesses.$inferInsert> = {};
      if (input.name !== undefined) fields.name = input.name;
      if (input.description !== undefined) fields.description = input.description;
      if (input.email !== undefined) fields.email = input.email;
      if (input.phone !== undefined) fields.phone = input.phone;
      if (input.address !== undefined) fields.address = input.address;
      if (input.profilePictureUrl !== undefined) fields.profilePictureUrl = input.profilePictureUrl;

      if (Object.keys(fields).length > 0) {
        await tx.update(businesses).set(fields).where(eq(businesses.id, id));
      }

      if (input.categoryIds !== undefined) {
        await tx.delete(businessCategories).where(eq(businessCategories.businessId, id));
        if (input.categoryIds.length > 0) {
          await tx
            .insert(businessCategories)
            .values(input.categoryIds.map((categoryId) => ({ businessId: id, categoryId })));
        }
      }

      if (input.serviceIds !== undefined) {
        await tx.delete(businessServices).where(eq(businessServices.businessId, id));
        if (input.serviceIds.length > 0) {
          await tx
            .insert(businessServices)
            .values(input.serviceIds.map((serviceId) => ({ businessId: id, serviceId })));
        }
      }

      return this.findById(id);
    });
  }

  async setStatus(id: string, status: "ACTIVE" | "SUSPENDED" | "REMOVED") {
    const fields: Partial<typeof businesses.$inferInsert> = { status };
    if (status === "REMOVED") fields.removedAt = new Date();
    await this.db.update(businesses).set(fields).where(eq(businesses.id, id));
  }

  async setVerified(id: string, isVerified: boolean) {
    const [updated] = await this.db
      .update(businesses)
      .set({ isVerified })
      .where(eq(businesses.id, id))
      .returning();
    if (!updated) {
      throw new NotFoundException({ error: "BUSINESS_NOT_FOUND", message: "Business does not exist" });
    }
    return updated;
  }

  async recomputeRating(businessId: string, executor: { execute: (query: any) => Promise<any> } = this.db) {
    await executor.execute(sql`
      UPDATE businesses
      SET average_rating = COALESCE((
        SELECT ROUND(AVG(rating)::numeric, 2)
        FROM reviews
        WHERE business_id = ${businessId} AND status = 'ACTIVE'
      ), 0),
      review_count = (
        SELECT COUNT(*) FROM reviews
        WHERE business_id = ${businessId} AND status = 'ACTIVE'
      )
      WHERE id = ${businessId}
    `);
  }
}
