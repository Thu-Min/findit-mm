import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { users } from "../../database/schema/user";

export interface UpdateProfileInput {
  name?: string;
  phoneNumber?: string;
  profilePictureUrl?: string;
}

@Injectable()
export class UserService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findById(id: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!user) {
      throw new NotFoundException({ error: "USER_NOT_FOUND", message: "User not found" });
    }
    return user;
  }

  async updateProfile(id: string, input: UpdateProfileInput) {
    const fields: Partial<typeof users.$inferInsert> = {};
    if (input.name !== undefined) fields.name = input.name;
    if (input.phoneNumber !== undefined) fields.phoneNumber = input.phoneNumber;
    if (input.profilePictureUrl !== undefined) fields.profilePictureUrl = input.profilePictureUrl;
    if (Object.keys(fields).length === 0) {
      throw new BadRequestException({ error: "VALIDATION_FAILED", message: "No fields to update" });
    }

    const [updated] = await this.db.update(users).set(fields).where(eq(users.id, id)).returning();
    return updated;
  }

  async setActive(id: string, isActive: boolean) {
    await this.db.update(users).set({ isActive }).where(eq(users.id, id));
  }
}
