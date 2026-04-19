import { ArrayNotEmpty, IsArray, IsEmail, IsOptional, IsString, IsUUID, MaxLength, MinLength } from "class-validator";

export class UpdateBusinessDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(255) name?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsString() @MaxLength(500) profilePictureUrl?: string;
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) categoryIds?: string[];
  @IsOptional() @IsArray() @IsUUID("4", { each: true }) serviceIds?: string[];
}

export class RespondToReviewDto {
  @IsString() @MinLength(1) @MaxLength(2000) text!: string;
}

export class SubmitClaimDto {
  @IsUUID() businessId!: string;
  @IsString() @MinLength(10) @MaxLength(2000) evidenceText!: string;
  @IsOptional() @IsString() @MaxLength(500) evidenceUrl?: string;
}
