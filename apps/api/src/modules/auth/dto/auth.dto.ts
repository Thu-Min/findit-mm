import { IsEmail, IsString, Length } from "class-validator";

export class RequestOtpDto {
  @IsEmail()
  email!: string;
}

export class VerifyOtpDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(6, 6, { message: "OTP code must be 6 digits" })
  code!: string;
}

export class RefreshTokenDto {
  @IsString()
  refreshToken!: string;
}
