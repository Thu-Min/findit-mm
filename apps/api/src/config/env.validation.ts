import { plainToInstance } from "class-transformer";
import { IsEnum, IsNumber, IsOptional, IsString, ValidateIf, validateSync } from "class-validator";

enum NodeEnv {
  Development = "development",
  Production = "production",
  Test = "test",
}

export class EnvironmentVariables {
  @IsEnum(NodeEnv)
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsNumber()
  @IsOptional()
  PORT?: number = 3000;

  @IsString()
  DATABASE_URL!: string;

  @IsString()
  @IsOptional()
  DATABASE_URL_TEST?: string;

  @IsString()
  JWT_SECRET!: string;

  @IsString()
  JWT_REFRESH_SECRET!: string;

  // Required in production: without it the email service falls back to logging
  // OTP codes to the console and no real email is ever delivered.
  @ValidateIf((o: EnvironmentVariables) => o.NODE_ENV === NodeEnv.Production || o.RESEND_API_KEY !== undefined)
  @IsString()
  RESEND_API_KEY?: string;

  // Required in production alongside RESEND_API_KEY; optional in development,
  // where the email service falls back to its default sender address.
  @ValidateIf((o: EnvironmentVariables) => o.NODE_ENV === NodeEnv.Production || o.EMAIL_FROM !== undefined)
  @IsString()
  EMAIL_FROM?: string;

  @IsString()
  @IsOptional()
  CORS_ORIGINS?: string = "http://localhost:3001,http://localhost:3002";
}

export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    const messages = errors
      .map((e) => Object.values(e.constraints ?? {}).join(", "))
      .join("; ");
    throw new Error(`Invalid environment configuration: ${messages}`);
  }
  return validated;
}
