import { ForbiddenException } from "@nestjs/common";
import { AdminRoleGuard } from "./admin-role.guard";
import { createExecutionContext } from "../../test/helpers/unit";

describe("AdminRoleGuard", () => {
  const guard = new AdminRoleGuard();

  it("allows a user with the ADMIN role", () => {
    const context = createExecutionContext({ user: { id: "admin-1", role: "ADMIN" } });
    expect(guard.canActivate(context)).toBe(true);
  });

  it("rejects a regular USER with 403 FORBIDDEN", () => {
    const context = createExecutionContext({ user: { id: "user-1", role: "USER" } });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    try {
      guard.canActivate(context);
    } catch (err) {
      expect((err as ForbiddenException).getResponse()).toMatchObject({ error: "FORBIDDEN" });
    }
  });

  it("rejects a request with no authenticated user", () => {
    const context = createExecutionContext({});
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
