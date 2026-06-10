import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { eq } from "drizzle-orm";
import { DATABASE, Database } from "../../database/database.module";
import { users } from "../../database/schema/user";
import { EmailService } from "../email/email.service";
import { JWT_CONFIG } from "./auth.constants";
import { OtpService } from "./otp.service";
import { RefreshTokenService } from "./refresh-token.service";

export interface AccessTokenPayload {
  sub: string;
  role: "USER" | "ADMIN";
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    profilePictureUrl: string | null;
    emailVerified: boolean;
    role: "USER" | "ADMIN";
  };
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly otp: OtpService,
    private readonly email: EmailService,
    private readonly refresh: RefreshTokenService,
  ) {}

  async requestOtp(email: string): Promise<void> {
    const code = await this.otp.createOtp(email);
    await this.email.sendOtpCode(email, code);
  }

  async verifyOtp(email: string, code: string): Promise<AuthResult> {
    await this.otp.verifyOtp(email, code);

    let [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user) {
      const [created] = await this.db
        .insert(users)
        .values({
          email,
          name: email.split("@")[0],
          emailVerified: true,
          role: "USER",
        })
        .returning();
      user = created;
    } else if (!user.emailVerified) {
      const [updated] = await this.db
        .update(users)
        .set({ emailVerified: true })
        .where(eq(users.id, user.id))
        .returning();
      user = updated;
    }

    return this.issueTokens(user);
  }

  async refreshTokens(presentedToken: string): Promise<AuthResult> {
    const newToken = await this.refresh.rotate(presentedToken);
    const [user] = await this.db.select().from(users).where(eq(users.id, newToken.userId)).limit(1);
    if (!user || !user.isActive) {
      await this.refresh.revoke(newToken.token);
      throw new UnauthorizedException({ error: "USER_INACTIVE", message: "This account has been deactivated" });
    }
    const accessToken = await this.signAccessToken(user.id, user.role);
    return {
      accessToken,
      refreshToken: newToken.token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profilePictureUrl: user.profilePictureUrl,
        emailVerified: user.emailVerified,
        role: user.role,
      },
    };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.refresh.revoke(refreshToken);
  }

  private async issueTokens(user: typeof users.$inferSelect): Promise<AuthResult> {
    const accessToken = await this.signAccessToken(user.id, user.role);
    const refreshRecord = await this.refresh.issue(user.id);
    return {
      accessToken,
      refreshToken: refreshRecord.token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        profilePictureUrl: user.profilePictureUrl,
        emailVerified: user.emailVerified,
        role: user.role,
      },
    };
  }

  private async signAccessToken(userId: string, role: "USER" | "ADMIN"): Promise<string> {
    const payload: AccessTokenPayload = { sub: userId, role };
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>("JWT_SECRET"),
      expiresIn: JWT_CONFIG.ACCESS_TOKEN_TTL,
    });
  }
}
