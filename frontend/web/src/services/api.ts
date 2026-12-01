import type { Role } from '@cdp/shared';

export type User = { id: string; email: string; role: Role };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(`${status} ${code}`);
  }
}

/** La terminal no guarda tokens: la sesión vive en una cookie httpOnly que pone la API. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...rest,
    headers: {
      ...(json !== undefined && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    // La API revalida la cuenta en cada petición: 401 = sesión vencida o cuenta desactivada,
    // 403 = el rol pudo haber cambiado. AuthProvider escucha estos avisos (hooks/useAuth.tsx).
    if (!path.startsWith('/auth/')) {
      if (res.status === 401) window.dispatchEvent(new Event(SESSION_LOST));
      if (res.status === 403) window.dispatchEvent(new Event(PERMISSION_DENIED));
    }
    throw new ApiError(res.status, body.error ?? res.statusText);
  }
  return (await res.json()) as T;
}

export const SESSION_LOST = 'cdp:session-lost';
export const PERMISSION_DENIED = 'cdp:permission-denied';

export const ERROR_TEXT: Record<string, string> = {
  credenciales_invalidas: 'Correo o contraseña incorrectos.',
  no_autenticado: 'Tu sesión expiró. Vuelve a entrar.',
  sin_permiso: 'Tu rol no tiene permiso para esta acción.',
  validacion: 'Revisa los datos del formulario.',
  nombre_duplicado: 'Ya existe un segmento con ese nombre.',
  no_encontrado: 'El registro ya no existe; recarga la página.',
};

export const errorText = (err: unknown) =>
  err instanceof ApiError
    ? (ERROR_TEXT[err.code] ?? `Error ${err.status}: ${err.code}`)
    : 'Sin conexión con el servidor.';
