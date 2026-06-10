/**
 * Chainable mock for the Drizzle db injected via the DATABASE token.
 *
 * Every root operation (select/insert/update/delete/execute, query.<table>.findMany/findFirst)
 * returns an awaitable chain. The awaited value is taken from a FIFO queue per
 * operation (queueSelect, queueInsert, ...). Queue a `QueuedDbError` to make the
 * awaited chain reject (e.g. to simulate a unique-constraint violation).
 *
 * Every chain method call is recorded in `invocations` so tests can assert on
 * `.set(...)` / `.values(...)` arguments.
 */

export class QueuedDbError {
  constructor(public readonly error: Error) {}
}

export interface ChainCall {
  method: string;
  args: unknown[];
}

export interface DbInvocation {
  op: string;
  calls: ChainCall[];
}

type Op = "select" | "insert" | "update" | "delete" | "execute" | "findMany" | "findFirst";

export interface MockDb {
  select: (...args: unknown[]) => unknown;
  insert: (...args: unknown[]) => unknown;
  update: (...args: unknown[]) => unknown;
  delete: (...args: unknown[]) => unknown;
  execute: (...args: unknown[]) => unknown;
  transaction: jest.Mock;
  query: Record<string, { findMany: (args?: unknown) => Promise<unknown>; findFirst: (args?: unknown) => Promise<unknown> }>;
  invocations: DbInvocation[];
  queueSelect(result: unknown): void;
  queueInsert(result: unknown): void;
  queueUpdate(result: unknown): void;
  queueDelete(result: unknown): void;
  queueExecute(result: unknown): void;
  queueFindMany(result: unknown): void;
  queueFindFirst(result: unknown): void;
  /** All invocations for one root op, in call order. */
  opCalls(op: Op): DbInvocation[];
  /** First argument passed to `.set(...)` on the given invocation. */
  setArg(invocation: DbInvocation): Record<string, unknown>;
  /** First argument passed to `.values(...)` on the given invocation. */
  valuesArg(invocation: DbInvocation): Record<string, unknown>;
}

export function createMockDb(): MockDb {
  const queues: Record<Op, unknown[]> = {
    select: [],
    insert: [],
    update: [],
    delete: [],
    execute: [],
    findMany: [],
    findFirst: [],
  };

  const defaults: Record<Op, () => unknown> = {
    select: () => {
      throw new Error("MockDb: no result queued for select() — call db.queueSelect(...)");
    },
    insert: () => [],
    update: () => [],
    delete: () => [],
    execute: () => undefined,
    findMany: () => [],
    findFirst: () => undefined,
  };

  const invocations: DbInvocation[] = [];

  function resolveNext(op: Op): unknown {
    const queue = queues[op];
    return queue.length > 0 ? queue.shift() : defaults[op]();
  }

  function settle(value: unknown): Promise<unknown> {
    return value instanceof QueuedDbError ? Promise.reject(value.error) : Promise.resolve(value);
  }

  function makeChain(op: Op, initialArgs: unknown[]): unknown {
    const invocation: DbInvocation = { op, calls: [{ method: op, args: initialArgs }] };
    invocations.push(invocation);
    let memo: { promise: Promise<unknown> } | null = null;

    const proxy: any = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === "then") {
            if (!memo) memo = { promise: settle(resolveNext(op)) };
            return memo.promise.then.bind(memo.promise);
          }
          if (prop === "catch" || prop === "finally") {
            if (!memo) memo = { promise: settle(resolveNext(op)) };
            const promise = memo.promise;
            return (...args: unknown[]) => (promise as any)[prop](...args);
          }
          if (typeof prop !== "string") return undefined;
          return (...args: unknown[]) => {
            invocation.calls.push({ method: prop, args });
            return proxy;
          };
        },
      },
    );
    return proxy;
  }

  function relational(method: "findMany" | "findFirst") {
    return (args?: unknown) => {
      invocations.push({ op: method, calls: [{ method, args: [args] }] });
      return settle(resolveNext(method));
    };
  }

  const db: MockDb = {
    select: (...args: unknown[]) => makeChain("select", args),
    insert: (...args: unknown[]) => makeChain("insert", args),
    update: (...args: unknown[]) => makeChain("update", args),
    delete: (...args: unknown[]) => makeChain("delete", args),
    execute: (...args: unknown[]) => makeChain("execute", args),
    transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(db)),
    query: new Proxy(
      {},
      {
        get: () => ({ findMany: relational("findMany"), findFirst: relational("findFirst") }),
      },
    ) as MockDb["query"],
    invocations,
    queueSelect: (r) => queues.select.push(r),
    queueInsert: (r) => queues.insert.push(r),
    queueUpdate: (r) => queues.update.push(r),
    queueDelete: (r) => queues.delete.push(r),
    queueExecute: (r) => queues.execute.push(r),
    queueFindMany: (r) => queues.findMany.push(r),
    queueFindFirst: (r) => queues.findFirst.push(r),
    opCalls: (op) => invocations.filter((i) => i.op === op),
    setArg: (invocation) =>
      (invocation.calls.find((c) => c.method === "set")?.args[0] ?? {}) as Record<string, unknown>,
    valuesArg: (invocation) =>
      (invocation.calls.find((c) => c.method === "values")?.args[0] ?? {}) as Record<string, unknown>,
  };

  return db;
}
