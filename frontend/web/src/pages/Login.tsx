import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Icon, type IconName } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { errorText } from '../services/api';

const HIGHLIGHTS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'merge',
    title: 'Perfil único',
    text: 'Une los datos de cada cliente que llegan desde las terminales.',
  },
  {
    icon: 'layers',
    title: 'Segmentos y activaciones',
    text: 'Define audiencias y decide qué mostrar a cada una.',
  },
  {
    icon: 'shield',
    title: 'Privado por diseño',
    text: 'Todo corre en el servidor y solo dentro de la red ZeroTier.',
  },
];

export function Login() {
  const { user, login, sessionEnded } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(60% 50% at 15% 10%, rgb(20 158 144 / 0.45), transparent 70%), radial-gradient(50% 45% at 90% 85%, rgb(14 116 144 / 0.35), transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgb(255 255 255) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
          aria-hidden="true"
        />

        <div className="relative flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-10 w-10 rounded-xl ring-1 ring-white/15" />
          <div className="leading-tight">
            <p className="font-semibold">CDP FKPS</p>
            <p className="text-sm text-slate-400">Customer Data Platform</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Cada cliente, <span className="text-brand-300">una sola vista.</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-200 ring-1 ring-white/10">
                  <Icon name={h.icon} className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-medium">{h.title}</p>
                  <p className="text-sm text-slate-400">{h.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-slate-500">
          <Icon name="network" className="h-4 w-4" />
          Acceso solo desde la red privada ZeroTier
        </p>
      </aside>

      <main className="flex items-center justify-center bg-canvas px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm animate-fade-in">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="/favicon.svg" alt="" className="h-10 w-10 rounded-xl" />
            <div className="leading-tight">
              <p className="font-semibold">CDP FKPS</p>
              <p className="text-sm text-slate-500">Customer Data Platform</p>
            </div>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h1>
          <p className="mt-1 text-sm text-slate-500">Entra con la cuenta que te asignó el administrador.</p>

          {sessionEnded && (
            <Alert tone="warning" className="mt-6">
              Tu sesión terminó. Vuelve a entrar para continuar.
            </Alert>
          )}
          <form onSubmit={submit} className="mt-8 space-y-5" aria-label="Iniciar sesión">
            <div>
              <label htmlFor="login-email" className="label">
                Correo
              </label>
              <input
                id="login-email"
                className="input py-2.5"
                type="email"
                autoComplete="username"
                placeholder="nombre@fkps.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="login-password" className="label">
                Contraseña
              </label>
              <input
                id="login-password"
                className="input py-2.5"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
              >
                {error}
              </p>
            )}
            <button className="btn-primary w-full py-2.5" disabled={busy}>
              {busy && (
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden="true"
                />
              )}
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
