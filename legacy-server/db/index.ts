import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { SERVER_CONFIG } from '../server/config.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isDatabaseConfigured = Boolean(
  SERVER_CONFIG.database.host &&
    SERVER_CONFIG.database.user &&
    SERVER_CONFIG.database.name
);

function createMockDb(): ReturnType<typeof drizzle<typeof schema>> {
  const noOp = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d?: { data?: unknown }) => d?.data ?? {},
    update: async (d?: { data?: unknown }) => d?.data ?? {},
    delete: async () => ({}),
  };

  const chainable = (): unknown =>
    new Proxy(() => {}, {
      get: (_target, prop) => {
        if (prop === 'then') {
          return (onFulfilled: (v: unknown[]) => unknown) => Promise.resolve([]).then(onFulfilled);
        }
        if (prop === 'catch') {
          return (onRejected: (e: unknown) => unknown) => Promise.resolve([]).catch(onRejected);
        }
        if (prop === 'finally') {
          return (onFinally: () => void) => Promise.resolve([]).finally(onFinally);
        }
        if (prop === 'query') {
          return new Proxy({}, { get: () => noOp });
        }
        return () => chainable();
      },
      apply: () => chainable(),
    });

  return new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
    get: (_target, prop) => {
      if (prop === 'query') {
        return new Proxy({}, { get: () => noOp });
      }
      return () => chainable();
    },
  });
}

export const createPool = () => {
  if (!isDatabaseConfigured) {
    return null;
  }
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: SERVER_CONFIG.database.host,
      user: SERVER_CONFIG.database.user,
      password: SERVER_CONFIG.database.password,
      database: SERVER_CONFIG.database.name,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

let db: ReturnType<typeof drizzle<typeof schema>>;
try {
  const pool = createPool();
  if (!pool) {
    console.warn('[AI Studio] Database not configured — using mock');
    db = createMockDb();
  } else {
    db = drizzle(pool, { schema });
  }
} catch (err) {
  console.warn('[AI Studio] Database not connected — using mock', err);
  db = createMockDb();
}

export { db };
