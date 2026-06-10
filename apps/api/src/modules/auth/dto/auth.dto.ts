import { IsEmail, IsString, Length } from "class-validator";
import type { RefreshTokenRequest, RequestOtpRequest, VerifyOtpRequest } from "@findit-mm/types";

export class RequestOtpDto implements RequestOtpRequest {
  @IsEmail()
  email!: string;
}

export class VerifyOtpDto implements VerifyOtpRequest {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(6, 6, { message: "OTP code must be 6 digits" })
  code!: string;
}

export class RefreshTokenDto implements RefreshTokenRequest {
  @IsString()
  refreshToken!: string;
}
