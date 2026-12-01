import type { Role } from '@cdp/shared';
import type { FastifyInstance } from 'fastify';
import { SESSION_COOKIE } from '../plugins/auth';

/*
 * Solo para pruebas. La API revalida cada sesión contra app_users (plugins/auth.ts), así que los
 * stubs de Prisma necesitan "cuentas" que respondan a appUser.findUnique. tsup no lo empaqueta porque
 * index.ts no lo importa.
 */

const IDS: Record<Role, string> = {
  usuario: '7d9f2a4e-1111-4c2b-9a3e-000000000010',
  qa: '7d9f2a4e-1111-4c2b-9a3e-000000000020',
  admin: '7d9f2a4e-1111-4c2b-9a3e-000000000001',
  superusuario: '7d9f2a4e-1111-4c2b-9a3e-000000000040',
};

export const userId = (role: Role) => IDS[role];

type Account = { email: string; role: Role; active: boolean };

/** Estado de las cuentas en la "base" de la prueba. Se puede cambiar dentro de un caso. */
export const accounts = new Map<string, Account>();

export function resetAccounts(): void {
  accounts.clear();
  for (const role of Object.keys(IDS) as Role[]) {
    accounts.set(IDS[role], { email: `${role}@fkps.local`, role, active: true });
  }
}
resetAccounts();

export const appUserStub = {
  findUnique: async ({ where }: { where: { id: string } }) => accounts.get(where.id) ?? null,
};

/** Cookie de sesión firmada con el rol indicado (el que trae el token, no necesariamente el actual). */
export const sessionCookie = (app: FastifyInstance, role: Role, sub = IDS[role]) =>
  `${SESSION_COOKIE}=${app.jwt.sign({ sub, email: `${role}@fkps.local`, role })}`;
