import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { ValidTokenGuard } from "./valid-token.guard";
import { createExecutionContext, expectHttpError } from "../../test/helpers/unit";

const SECRET = "unit-test-secret";

describe("ValidTokenGuard", () => {
  let guard: ValidTokenGuard;
  let jwt: JwtService;
  let reflector: { getAllAndOverride: jest.Mock };

  beforeEach(() => {
    jwt = new JwtService({});
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    const config = { get: jest.fn().mockReturnValue(SECRET) } as unknown as ConfigService;
    guard = new ValidTokenGuard(jwt, config, reflector as unknown as Reflector);
  });

  function buildContext(authorization?: string) {
    const request: Record<string, unknown> = {
      headers: authorization ? { authorization } : {},
    };
    return { request, context: createExecutionContext(request) };
  }

  it("allows a valid token and attaches { id, role } to the request", async () => {
    const token = await jwt.signAsync(
      { sub: "user-1", role: "USER" },
      { secret: SECRET, expiresIn: "15m" },
    );
    const { request, context } = buildContext(`Bearer ${token}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: "user-1", role: "USER" });
  });

  it("rejects an expired token with TOKEN_INVALID", async () => {
    const token = await jwt.signAsync(
      { sub: "user-1", role: "USER", exp: Math.floor(Date.now() / 1000) - 60 },
      { secret: SECRET },
    );
    const { context } = buildContext(`Bearer ${token}`);

    await expectHttpError(guard.canActivate(context), UnauthorizedException, "TOKEN_INVALID");
  });

  it("rejects a malformed token with TOKEN_INVALID", async () => {
    const { context } = buildContext("Bearer not-a-real-jwt");
    await expectHttpError(guard.canActivate(context), UnauthorizedException, "TOKEN_INVALID");
  });

  it("rejects a token signed with the wrong secret", async () => {
    const token = await jwt.signAsync(
      { sub: "user-1", role: "USER" },
      { secret: "some-other-secret", expiresIn: "15m" },
    );
    const { context } = buildContext(`Bearer ${token}`);

    await expectHttpError(guard.canActivate(context), UnauthorizedException, "TOKEN_INVALID");
  });

  it("rejects a missing Authorization header with UNAUTHORIZED", async () => {
    const { context } = buildContext();
    await expectHttpError(guard.canActivate(context), UnauthorizedException, "UNAUTHORIZED");
  });

  it("rejects a non-Bearer scheme", async () => {
    const { context } = buildContext("Basic dXNlcjpwYXNz");
    await expectHttpError(guard.canActivate(context), UnauthorizedException, "UNAUTHORIZED");
  });

  it("rejects a Bearer header with no token", async () => {
    const { context } = buildContext("Bearer");
    await expectHttpError(guard.canActivate(context), UnauthorizedException, "UNAUTHORIZED");
  });

  it("allows @Public() routes without any token", async () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    const { request, context } = buildContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });

  // Note: the guard is intentionally stateless (signature-only verification of a
  // 15-minute JWT); deactivated users are cut off at refresh time, which is
  // covered by AuthService.refreshTokens USER_INACTIVE tests.
});
