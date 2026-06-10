import type { ExecutionContext } from "@nestjs/common";
import { HttpException } from "@nestjs/common";

/** Minimal ExecutionContext for guard unit tests. */
export function createExecutionContext(request: Record<string, unknown>): ExecutionContext {
  const handler = () => undefined;
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
    getHandler: () => handler,
    getClass: () => class TestController {},
    getArgs: () => [],
    getArgByIndex: () => undefined,
    switchToRpc: () => {
      throw new Error("not implemented");
    },
    switchToWs: () => {
      throw new Error("not implemented");
    },
    getType: () => "http",
  } as unknown as ExecutionContext;
}

/**
 * Asserts the promise rejects with the given HttpException subtype and
 * machine-readable error code (the `error` field of the response body).
 */
export async function expectHttpError(
  promise: Promise<unknown>,
  exception: new (...args: never[]) => HttpException,
  errorCode: string,
): Promise<HttpException> {
  let caught: unknown;
  try {
    await promise;
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeDefined();
  expect(caught).toBeInstanceOf(exception);
  const httpError = caught as HttpException;
  expect((httpError.getResponse() as Record<string, unknown>).error).toBe(errorCode);
  return httpError;
}
