import { testDatabaseUrl } from "./constants";

// Runs in every test worker before test modules load, so AppModule's
// ConfigModule validation sees a complete test environment.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDatabaseUrl();
// Pin DATABASE_URL_TEST too: importing AppModule loads apps/api/.env via
// ConfigModule, and a developer's personal DATABASE_URL_TEST would otherwise
// silently redirect any testDatabaseUrl() call made after that import.
process.env.DATABASE_URL_TEST = testDatabaseUrl();
process.env.JWT_SECRET = process.env.JWT_SECRET ?? "integration-test-jwt-secret";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET ?? "integration-test-refresh-secret";
// RESEND_API_KEY intentionally unset: EmailService falls back to console logging
// and OTP codes are read straight from the database.
