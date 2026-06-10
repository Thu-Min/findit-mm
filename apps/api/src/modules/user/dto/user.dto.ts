import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from "class-validator";
import { Type } from "class-transformer";
import type {
  CreateReportRequest,
  CreateReviewRequest,
  PaginationQuery,
  SearchRequest,
  UpdateProfileRequest,
} from "@findit-mm/types";

export class SearchDto implements SearchRequest {
  @IsOptional() @IsUUID() cityId?: string;
  @IsOptional() @IsUUID() townshipId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class PaginationDto implements PaginationQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class CreateReviewDto implements CreateReviewRequest {
  @IsInt() @Min(1) @Max(5) rating!: number;
  @IsString() @MinLength(1) @MaxLength(2000) text!: string;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string;
}

export class CreateReportDto implements CreateReportRequest {
  @IsEnum(["SPAM", "INAPPROPRIATE", "FAKE", "OTHER"])
  reason!: "SPAM" | "INAPPROPRIATE" | "FAKE" | "OTHER";

  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class UpdateProfileDto implements UpdateProfileRequest {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(50) phoneNumber?: string;
  @IsOptional() @IsString() @MaxLength(500) profilePictureUrl?: string;
}
