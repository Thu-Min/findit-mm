import { IsArray, IsEmail, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from "class-validator";
import { Type } from "class-transformer";
import type {
  PaginationQuery,
  RespondToReviewRequest,
  SubmitClaimRequest,
  UpdateBusinessRequest,
  UpdateProfileRequest,
} from "@findit-mm/types";

export class UpdateBusinessDto implements UpdateBusinessRequest {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(255) name?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsString() @MaxLength(500) profilePictureUrl?: string;
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) categoryIds?: string[];
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) serviceIds?: string[];
}

export class RespondToReviewDto implements RespondToReviewRequest {
  @IsString() @MinLength(1) @MaxLength(2000) text!: string;
}

export class SubmitClaimDto implements SubmitClaimRequest {
  @IsUUID() businessId!: string;
  @IsString() @MinLength(10) @MaxLength(2000) evidenceText!: string;
  @IsOptional() @IsString() @MaxLength(500) evidenceUrl?: string;
}

export class PaginationDto implements PaginationQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
}

export class UpdateProfileDto implements UpdateProfileRequest {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(50) phoneNumber?: string;
  @IsOptional() @IsString() @MaxLength(500) profilePictureUrl?: string;
}
