import { ArrayNotEmpty, IsArray, IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from "class-validator";
import { Type } from "class-transformer";
import type {
  AuditLogQuery,
  CreateBusinessRequest,
  CreateCategoryRequest,
  CreateCityRequest,
  CreateServiceRequest,
  CreateTownshipRequest,
  HideResponseRequest,
  HideReviewRequest,
  InviteAdminRequest,
  ListBusinessesAdminRequest,
  PaginationQuery,
  ResolveClaimRequest,
  ResolveReportRequest,
  UpdateBusinessAdminRequest,
  VerifyBusinessRequest,
} from "@findit-mm/types";

export class ResolveReportDto implements ResolveReportRequest {
  @IsEnum(["RESOLVED", "DISMISSED"])
  action!: "RESOLVED" | "DISMISSED";
}

export class ResolveClaimDto implements ResolveClaimRequest {
  @IsEnum(["APPROVED", "REJECTED"])
  action!: "APPROVED" | "REJECTED";

  @IsOptional() @IsString() @MaxLength(1000)
  rejectionReason?: string;
}

export class HideReviewDto implements HideReviewRequest {
  @IsString() @MinLength(3) @MaxLength(500)
  reason!: string;
}

export class CreateBusinessDto implements CreateBusinessRequest {
  @IsString() @MinLength(1) @MaxLength(255) name!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string;
  @IsString() @MaxLength(500) address!: string;
  @IsUUID() townshipId!: string;
  @IsArray() @ArrayNotEmpty() @IsUUID("4", { each: true }) categoryIds!: string[];
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) serviceIds?: string[];
}

export class UpdateBusinessAdminDto implements UpdateBusinessAdminRequest {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(255) name?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsString() @MaxLength(500) profilePictureUrl?: string;
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) categoryIds?: string[];
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) serviceIds?: string[];
  @IsOptional() @IsEnum(["ACTIVE", "SUSPENDED", "REMOVED"])
  status?: "ACTIVE" | "SUSPENDED" | "REMOVED";
}

export class ListBusinessesAdminDto implements ListBusinessesAdminRequest {
  @IsOptional() @IsEnum(["ACTIVE", "SUSPENDED", "REMOVED"])
  status?: "ACTIVE" | "SUSPENDED" | "REMOVED";

  @IsOptional() @IsUUID() cityId?: string;
  @IsOptional() @IsUUID() townshipId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class VerifyBusinessDto implements VerifyBusinessRequest {
  @IsBoolean() isVerified!: boolean;
}

export class HideResponseDto implements HideResponseRequest {
  @IsString() @MinLength(3) @MaxLength(500)
  reason!: string;
}

export class CreateNamedDto implements CreateCityRequest, CreateCategoryRequest, CreateServiceRequest {
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
}

export class CreateTownshipDto implements CreateTownshipRequest {
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
  @IsUUID() cityId!: string;
}

export class InviteAdminDto implements InviteAdminRequest {
  @IsEmail() email!: string;
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
}

export class AuditLogQueryDto implements AuditLogQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class PaginationQueryDto implements PaginationQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}
