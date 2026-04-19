import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from "class-validator";
import { Type } from "class-transformer";

export class SearchDto {
  @IsOptional() @IsUUID() cityId?: string;
  @IsOptional() @IsUUID() townshipId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class PaginationDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class CreateReviewDto {
  @IsInt() @Min(1) @Max(5) rating!: number;
  @IsString() @MinLength(1) @MaxLength(2000) text!: string;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string;
}

export class CreateReportDto {
  @IsEnum(["SPAM", "INAPPROPRIATE", "FAKE", "OTHER"])
  reason!: "SPAM" | "INAPPROPRIATE" | "FAKE" | "OTHER";

  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(50) phoneNumber?: string;
  @IsOptional() @IsString() @MaxLength(500) profilePictureUrl?: string;
}
