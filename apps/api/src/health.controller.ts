import { Controller, Get, Inject } from "@nestjs/common";
import { sql } from "drizzle-orm";
import { SkipThrottle } from "@nestjs/throttler";
import { DATABASE, Database } from "./database/database.module";

@Controller("health")
@SkipThrottle()
export class HealthController {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  @Get()
  async check() {
    try {
      await this.db.execute(sql`SELECT 1`);
      return { status: "ok", database: "connected" };
    } catch (err) {
      return { status: "degraded", database: "disconnected" };
    }
  }
}
