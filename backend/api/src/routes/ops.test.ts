import type { Role } from '@cdp/shared';
import { Prisma, type PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app';
import { loadConfig } from '../config';
import { appUserStub, sessionCookie } from '../testing/sessions';

// Sin base de datos: se guardan los filtros que recibe Prisma para ver qué alcance usó cada rol.
type Where = Record<string, unknown> | undefined;
const calls = {
  customerCount: [] as Where[],
  eventCount: [] as Where[],
  mergeCount: 0,
  rawSql: [] as string[],
};

const prismaStub = {
  appUser: appUserStub,
  customer: {
    count: async (args?: { where?: Where }) => {
      calls.customerCount.push(args?.where);
      return 10;
    },
  },
  event: {
    count: async (args?: { where?: Where }) => {
      calls.eventCount.push(args?.where);
      return 5;
    },
    groupBy: async () => [],
  },
  segment: { count: async () => 2 },
  terminal: { count: async () => 1 },
  identityMerge: {
    count: async () => {
      calls.mergeCount++;
      return 3;
    },
  },
  // Tagged template: se reconstruye la consulta completa, con los fragmentos condicionales
  $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.rawSql.push(Prisma.sql(strings, ...values).sql);
    return [];
  },
} as unknown as PrismaClient;

const cfg = loadConfig({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://x:y@127.0.0.1:5432/test',
  JWT_SECRET: 'x'.repeat(40),
  IDENTITY_PEPPER: 'p'.repeat(20),
});

let app: Awaited<ReturnType<typeof buildApp>>;
const overview = (role: Role) =>
  app.inject({ method: 'GET', url: '/api/stats/overview', headers: { cookie: sessionCookie(app, role) } });

beforeAll(async () => {
  app = await buildApp({ cfg, prisma: prismaStub });
});
afterAll(() => app.close());
beforeEach(() => {
  calls.customerCount = [];
  calls.eventCount = [];
  calls.mergeCount = 0;
  calls.rawSql = [];
});

describe('GET /api/stats/overview · alcance por rol', () => {
  it('QA ve el dashboard calculado solo con perfiles sintéticos', async () => {
    const res = await overview('qa');
    expect(res.statusCode).toBe(200);
    expect(res.json().syntheticOnly).toBe(true);
    expect(calls.customerCount[0]).toEqual({ synthetic: true });
    expect(calls.eventCount[0]).toMatchObject({ customer: { synthetic: true } });
    expect(calls.rawSql.every((s) => /synthetic/.test(s))).toBe(true);
  });

  it('admin ve todos los perfiles', async () => {
    const res = await overview('admin');
    expect(res.json().syntheticOnly).toBe(false);
    expect(calls.customerCount[0]).toEqual({});
    expect(calls.eventCount[0]).not.toHaveProperty('customer');
    expect(calls.rawSql.some((s) => /synthetic/.test(s))).toBe(false);
  });

  it.each<Role>(['usuario', 'qa'])('%s no recibe cuántas fusiones hay pendientes', async (role) => {
    const res = await overview(role);
    expect(res.json().pendingMerges).toBeNull();
    expect(calls.mergeCount).toBe(0);
  });

  it.each<Role>(['admin', 'superusuario'])('%s sí recibe las fusiones pendientes', async (role) => {
    expect((await overview(role)).json().pendingMerges).toBe(3);
  });
});
