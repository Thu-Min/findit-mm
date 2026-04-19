import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { and, eq } from "drizzle-orm";
import type { Request } from "express";
import { DATABASE, Database } from "../database/database.module";
import { businessClaims } from "../database/schema/claim";
import { businesses } from "../database/schema/business";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";

export const BUSINESS_ID_PARAM_KEY = "businessIdParam";

export const BusinessOwnership = (paramName: string = "businessId") =>
  Reflect.metadata(BUSINESS_ID_PARAM_KEY, paramName);

@Injectable()
export class BusinessOwnershipGuard implements CanActivate {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const paramName = this.reflector.get<string>(BUSINESS_ID_PARAM_KEY, context.getHandler()) ?? "businessId";
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException({ error: "UNAUTHORIZED", message: "Authentication required" });
    }

    const rawParam = request.params?.[paramName];
    const businessId = typeof rawParam === "string" ? rawParam : Array.isArray(rawParam) ? rawParam[0] : undefined;
    if (!businessId) {
      throw new ForbiddenException({
        error: "BUSINESS_ID_MISSING",
        message: `Route param "${paramName}" required`,
      });
    }

    const [business] = await this.db
      .select({ id: businesses.id })
      .from(businesses)
      .where(eq(businesses.id, businessId))
      .limit(1);

    if (!business) {
      throw new NotFoundException({ error: "BUSINESS_NOT_FOUND", message: "Business does not exist" });
    }

    const [claim] = await this.db
      .select({ id: businessClaims.id })
      .from(businessClaims)
      .where(
        and(
          eq(businessClaims.userId, user.id),
          eq(businessClaims.businessId, businessId),
          eq(businessClaims.status, "APPROVED"),
        ),
      )
      .limit(1);

    if (!claim) {
      throw new ForbiddenException({
        error: "NOT_BUSINESS_OWNER",
        message: "You do not own this business",
      });
    }

    return true;
  }
}
