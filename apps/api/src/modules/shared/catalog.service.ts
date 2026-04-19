import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { cities, townships } from "../../database/schema/location";
import { categories, services } from "../../database/schema/catalog";
import { AuditLogService } from "./audit-log.service";

@Injectable()
export class CatalogService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly audit: AuditLogService,
  ) {}

  async listCities() {
    return this.db.query.cities.findMany({
      orderBy: (c, { asc }) => asc(c.name),
    });
  }

  async listTownships(cityId?: string) {
    return this.db.query.townships.findMany({
      where: cityId ? eq(townships.cityId, cityId) : undefined,
      orderBy: (t, { asc }) => asc(t.name),
    });
  }

  async listCategories() {
    return this.db.query.categories.findMany({ orderBy: (c, { asc }) => asc(c.name) });
  }

  async listServices() {
    return this.db.query.services.findMany({ orderBy: (s, { asc }) => asc(s.name) });
  }

  async createCity(name: string, adminId: string) {
    const [city] = await this.db.insert(cities).values({ name }).returning().catch((err) => {
      if (String(err).includes("unique")) {
        throw new ConflictException({ error: "CITY_EXISTS", message: "City with this name exists" });
      }
      throw err;
    });
    await this.audit.record({ actorId: adminId, action: "CITY_CREATED", targetType: "CITY", targetId: city.id });
    return city;
  }

  async createTownship(name: string, cityId: string, adminId: string) {
    const [cityExists] = await this.db.select({ id: cities.id }).from(cities).where(eq(cities.id, cityId)).limit(1);
    if (!cityExists) {
      throw new NotFoundException({ error: "CITY_NOT_FOUND", message: "City does not exist" });
    }

    const [township] = await this.db.insert(townships).values({ name, cityId }).returning().catch((err) => {
      if (String(err).includes("unique")) {
        throw new ConflictException({
          error: "TOWNSHIP_EXISTS",
          message: "Township with this name already exists in this city",
        });
      }
      throw err;
    });
    await this.audit.record({
      actorId: adminId,
      action: "TOWNSHIP_CREATED",
      targetType: "TOWNSHIP",
      targetId: township.id,
    });
    return township;
  }

  async createCategory(name: string, adminId: string) {
    const [category] = await this.db.insert(categories).values({ name }).returning().catch((err) => {
      if (String(err).includes("unique")) {
        throw new ConflictException({ error: "CATEGORY_EXISTS", message: "Category with this name exists" });
      }
      throw err;
    });
    await this.audit.record({
      actorId: adminId,
      action: "CATEGORY_CREATED",
      targetType: "CATEGORY",
      targetId: category.id,
    });
    return category;
  }

  async createService(name: string, adminId: string) {
    const [service] = await this.db.insert(services).values({ name }).returning().catch((err) => {
      if (String(err).includes("unique")) {
        throw new ConflictException({ error: "SERVICE_EXISTS", message: "Service with this name exists" });
      }
      throw err;
    });
    await this.audit.record({
      actorId: adminId,
      action: "SERVICE_CREATED",
      targetType: "SERVICE",
      targetId: service.id,
    });
    return service;
  }
}
