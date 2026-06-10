import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { AuthTokenResponse, RequestOtpResponse } from "@findit-mm/types";
import { AuthService } from "./auth.service";
import { RefreshTokenDto, RequestOtpDto, VerifyOtpDto } from "./dto/auth.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("request-otp")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 15 * 60 * 1000 } })
  async requestOtp(@Body() dto: RequestOtpDto): Promise<RequestOtpResponse> {
    await this.auth.requestOtp(dto.email);
    return { message: "OTP sent to your email" };
  }

  @Post("verify-otp")
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto): Promise<AuthTokenResponse> {
    return this.auth.verifyOtp(dto.email, dto.code);
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto): Promise<AuthTokenResponse> {
    return this.auth.refreshTokens(dto.refreshToken);
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.auth.logout(dto.refreshToken);
  }
}
