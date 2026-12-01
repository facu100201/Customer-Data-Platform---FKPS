import { ROLE_LABELS, type Permission } from '@cdp/shared';
import { Suspense } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Icon, initials, type IconName } from './ui';

type NavItem = { to: string; label: string; perm: Permission; icon: IconName };

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: 'General',
    items: [
      { to: '/', label: 'Dashboard', perm: 'dashboard:read', icon: 'dashboard' },
      { to: '/terminal', label: 'Terminal', perm: 'events:write', icon: 'terminal' },
    ],
  },
  {
    section: 'Clientes',
    items: [
      { to: '/clientes', label: 'Clientes 360', perm: 'customers:read', icon: 'users' },
      { to: '/identidades', label: 'Identidades', perm: 'merges:review', icon: 'merge' },
      { to: '/segmentos', label: 'Segmentos', perm: 'segments:read', icon: 'layers' },
      { to: '/activaciones', label: 'Activaciones', perm: 'segments:read', icon: 'send' },
    ],
  },
  {
    section: 'Análisis',
    items: [{ to: '/simulador', label: 'Simulador', perm: 'simulator:run', icon: 'sliders' }],
  },
  {
    section: 'Operación',
    items: [
      { to: '/terminales', label: 'Terminales', perm: 'terminals:read', icon: 'server' },
      { to: '/seguridad', label: 'Seguridad', perm: 'security:read', icon: 'shield' },
      { to: '/qa', label: 'QA y auditoría', perm: 'audit:read', icon: 'clipboard' },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((s) => s.items);

/** Sección actual para el encabezado (la ruta más larga que coincide). */
function currentItem(pathname: string) {
  return [...ALL_ITEMS]
    .sort((a, b) => b.to.length - a.to.length)
    .find((n) => (n.to === '/' ? pathname === '/' : pathname === n.to || pathname.startsWith(`${n.to}/`)));
}

function PageLoading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="skeleton block h-8 w-64" />
      <span className="skeleton block h-4 w-96 max-w-full" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="skeleton block h-24 rounded-(--radius-card)" />
        ))}
      </div>
    </div>
  );
}

export function Layout() {
  const { user, logout, allowed } = useAuth();
  const { pathname } = useLocation();
  const current = currentItem(pathname);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="z-20 shrink-0 bg-slate-950 text-slate-300 md:sticky md:top-0 md:flex md:h-screen md:w-64 md:flex-col">
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          <img src="/favicon.svg" alt="" className="h-9 w-9 rounded-lg ring-1 ring-white/10" />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">CDP FKPS</p>
            <p className="text-xs text-slate-400">Customer Data Platform</p>
          </div>
        </div>

        <nav
          aria-label="Principal"
          className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:gap-5 md:overflow-y-auto md:pt-2"
        >
          {NAV.map(({ section, items }) => {
            const visible = items.filter((n) => allowed(n.perm));
            if (visible.length === 0) return null;
            return (
              <div key={section} className="flex gap-1 md:flex-col md:gap-0.5">
                <p className="hidden px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase md:block">
                  {section}
                </p>
                {visible.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    end={n.to === '/'}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors ${
                        isActive
                          ? 'bg-white/10 font-medium text-white'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          name={n.icon}
                          className={`h-4.5 w-4.5 ${isActive ? 'text-brand-300' : 'text-slate-500 group-hover:text-slate-300'}`}
                        />
                        {n.label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="hidden border-t border-white/10 px-5 py-4 md:block">
          <p className="flex items-center gap-2 text-xs text-slate-400">
            <Icon name="network" className="h-4 w-4 text-brand-300" />
            Red privada ZeroTier
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white/80 px-4 py-3 backdrop-blur md:px-8">
          <p className="flex min-w-0 items-center gap-2 text-sm text-slate-500">
            {current && <Icon name={current.icon} className="h-4 w-4 text-slate-400" />}
            <span className="truncate">{current?.label ?? 'CDP FKPS'}</span>
          </p>
          <div className="flex items-center gap-3">
            {user && (
              <div className="flex items-center gap-2.5">
                <span
                  className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white"
                  aria-hidden="true"
                >
                  {initials(user.email)}
                </span>
                <div className="hidden leading-tight sm:block">
                  <p className="text-sm font-medium text-slate-800">{user.email}</p>
                  <p className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</p>
                </div>
              </div>
            )}
            <button className="btn-ghost btn-sm" onClick={() => void logout()}>
              <Icon name="logout" className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 animate-fade-in px-4 py-6 md:px-8 md:py-8">
          {/* Espera el código de cada sección (lazy en main.tsx) */}
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
