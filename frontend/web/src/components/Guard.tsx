import type { Permission } from '@cdp/shared';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { EmptyState } from './ui';

/** Protege una ruta: sin sesión manda al login; sin permiso muestra un aviso. */
export function Guard({ perm, children }: { perm?: Permission; children: ReactNode }) {
  const { user, loading, allowed } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div
        className="flex min-h-[40vh] items-center justify-center gap-3 text-sm text-slate-500"
        role="status"
      >
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
        Cargando…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (perm && !allowed(perm)) {
    return (
      <div className="card">
        <EmptyState icon="lock" title="Tu rol no tiene acceso a esta sección.">
          Pide a un administrador que revise tus permisos si necesitas entrar aquí.
        </EmptyState>
      </div>
    );
  }
  return <>{children}</>;
}
