import { useState } from 'react';
import {
  Alert,
  CardHeader,
  EmptyState,
  Icon,
  LiveDot,
  PageTitle,
  SkeletonRows,
  Stat,
} from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';
import { useStream } from '../hooks/useStream';
import { api, errorText } from '../services/api';

type TerminalRow = {
  id: string;
  label: string | null;
  ztIp: string | null;
  userAgent: string | null;
  lastHeartbeat: string;
  online: boolean;
};
type Merge = {
  id: string;
  winnerId: string;
  loserId: string;
  score: string;
  reasons: string[];
  createdAt: string;
};
type SecurityAlert = {
  id: string;
  severity: string;
  category: string;
  summary: string;
  excerpt: string;
  model: string;
  createdAt: string;
  acknowledgedBy: string | null;
};
type AuditRow = {
  id: string;
  action: string;
  ip: string | null;
  at: string;
  actor: { email: string; role: string } | null;
};
type Notice = { text: string; error: boolean };

const SEVERITY: Record<string, { label: string; cls: string }> = {
  low: { label: 'Baja', cls: 'badge-neutral' },
  medium: { label: 'Media', cls: 'badge-warning' },
  high: { label: 'Alta', cls: 'badge-serious' },
  critical: { label: 'Crítica', cls: 'badge-danger' },
};

const CATEGORY: Record<string, string> = {
  path_traversal: 'Path traversal',
  sql_injection: 'Inyección SQL',
  xss: 'XSS',
  scanner: 'Escáner de vulnerabilidades',
  burst_4xx: 'Ráfaga de errores 4xx',
  burst_5xx: 'Ráfaga de errores 5xx',
  brute_force: 'Fuerza bruta en el login',
  outside_zerotier: 'Tráfico fuera de ZeroTier',
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

export function Terminals() {
  const { data, error, loading, reload } = useApi<TerminalRow[]>('/terminals');
  useStream({ terminal: reload });
  const online = data?.filter((t) => t.online).length ?? 0;
  const first = loading && !data;

  return (
    <>
      <PageTitle
        title="Terminales (dumb terminals)"
        description="Equipos ligeros de la red ZeroTier que generan eventos. Se consideran en línea con un heartbeat en los últimos 60 segundos."
      />
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="En línea" value={online} icon="activity" tone="emerald" loading={first} />
        <Stat
          label="Fuera de línea"
          value={(data?.length ?? 0) - online}
          icon="server"
          tone="slate"
          loading={first}
        />
        <Stat label="Registradas" value={data?.length ?? 0} icon="network" loading={first} />
      </div>
      {data?.length === 0 ? (
        <div className="card">
          <EmptyState icon="server" title="Ninguna terminal se ha conectado todavía">
            Abre la sección Terminal desde otro equipo de la red o corre el simulador de terminales.
          </EmptyState>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {first &&
            Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="skeleton block h-24 rounded-(--radius-card)" />
            ))}
          {data?.map((t) => (
            <div
              key={t.id}
              className={`card p-4 transition ${t.online ? 'hover:shadow-(--shadow-raised)' : 'bg-slate-50/60 shadow-none'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-mono text-sm font-medium" title={t.id}>
                  {t.id}
                </p>
                <LiveDot on={t.online} />
              </div>
              <p className={`mt-1 text-xs font-medium ${t.online ? 'text-emerald-700' : 'text-slate-400'}`}>
                {t.online ? 'En línea' : 'Fuera de línea'}
              </p>
              <p className="mt-2 font-mono text-xs text-slate-500">{t.ztIp ?? 'sin IP'}</p>
              <p className="text-xs text-slate-400 tabular-nums">
                {new Date(t.lastHeartbeat).toLocaleTimeString('es-MX')}
              </p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function Identities() {
  const { data, error, loading, reload } = useApi<Merge[]>('/merges?status=pending');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const decide = async (id: string, decision: 'approve' | 'reject') => {
    setBusyId(id);
    try {
      await api(`/merges/${id}/${decision}`, { method: 'POST' });
      setNotice({
        text: decision === 'approve' ? 'Perfiles fusionados.' : 'Fusión rechazada.',
        error: false,
      });
    } catch (err) {
      setNotice({ text: errorText(err), error: true });
    } finally {
      setBusyId(null);
    }
    reload();
  };

  return (
    <>
      <PageTitle
        title="Revisión de identidades"
        description="Coincidencias probabilísticas con puntaje entre 0.60 y 0.85. Arriba de 0.85 el CDP fusiona solo; abajo de 0.60 las descarta."
      />
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone={notice.error ? 'error' : 'success'} className="mb-4">
          {notice.text}
        </Alert>
      )}
      {loading && !data && <span className="skeleton block h-20 rounded-(--radius-card)" />}
      {data?.length === 0 && (
        <div className="card">
          <EmptyState icon="check" title="No hay coincidencias pendientes.">
            Las nuevas coincidencias dudosas aparecerán aquí para que decidas si se fusionan.
          </EmptyState>
        </div>
      )}
      <div className="space-y-3">
        {data?.map((m) => {
          const score = Number(m.score);
          return (
            <div key={m.id} className="card flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge-neutral font-mono">{m.loserId.slice(0, 8)}</span>
                  <Icon name="chevronRight" className="h-4 w-4 text-slate-400" />
                  <span className="badge-brand font-mono">{m.winnerId.slice(0, 8)}</span>
                  <span className="ml-1 text-slate-500">puntaje</span>
                  <b className="tabular-nums">{score.toFixed(2)}</b>
                </div>
                <div
                  className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-full bg-brand-500"
                    style={{ width: `${Math.min(100, Math.max(0, score * 100))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">{m.reasons.join(' · ')}</p>
              </div>
              <div className="flex gap-2">
                <button
                  className="btn-primary"
                  disabled={busyId === m.id}
                  onClick={() => void decide(m.id, 'approve')}
                >
                  Fusionar
                </button>
                <button
                  className="btn-ghost"
                  disabled={busyId === m.id}
                  onClick={() => void decide(m.id, 'reject')}
                >
                  Rechazar
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function Security() {
  const { allowed } = useAuth();
  const { data, error, loading, reload } = useApi<SecurityAlert[]>('/security/alerts');
  const [ackError, setAckError] = useState<string | null>(null);
  useStream({ alert: reload });

  const ack = async (id: string) => {
    setAckError(null);
    try {
      await api(`/security/alerts/${id}/ack`, { method: 'POST' });
    } catch (err) {
      setAckError(errorText(err));
    }
    reload();
  };

  const open = data?.filter((a) => !a.acknowledgedBy).length ?? 0;

  return (
    <>
      <PageTitle
        title="Seguridad (Sentinel + Ollama)"
        description="El Sentinel lee los logs de Apache y los logins fallidos, filtra con reglas y le pide a un modelo local de Ollama que clasifique lo sospechoso. Nada sale del servidor."
      >
        {!allowed('security:manage') && (
          <span className="badge-neutral" title="Atender alertas requiere el rol Superusuario">
            Solo lectura
          </span>
        )}
        {data && data.length > 0 && (
          <span className={open > 0 ? 'badge-danger' : 'badge-success'}>
            {open > 0 ? `${open} sin atender` : 'Todo atendido'}
          </span>
        )}
      </PageTitle>
      {(error ?? ackError) && (
        <Alert tone="error" className="mb-4">
          {error ?? ackError}
        </Alert>
      )}
      {loading && !data && <span className="skeleton block h-28 rounded-(--radius-card)" />}
      {data?.length === 0 && (
        <div className="card">
          <EmptyState icon="shield" title="Sin alertas.">
            El Sentinel no ha encontrado tráfico sospechoso.
          </EmptyState>
        </div>
      )}
      <div className="space-y-3">
        {data?.map((a) => {
          const sev = SEVERITY[a.severity] ?? { label: a.severity, cls: 'badge-neutral' };
          return (
            <article key={a.id} className={`card ${a.acknowledgedBy ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={sev.cls}>
                  <Icon name="alert" className="h-3 w-3" />
                  {sev.label}
                </span>
                <h2 className="text-sm font-semibold">{CATEGORY[a.category] ?? a.category}</h2>
                <span className="text-xs text-slate-400">
                  {dateTime(a.createdAt)} · {a.model}
                </span>
                {a.acknowledgedBy && <span className="badge-success ml-auto">Atendida</span>}
                {allowed('security:manage') && !a.acknowledgedBy && (
                  <button className="btn-ghost btn-sm ml-auto" onClick={() => void ack(a.id)}>
                    Marcar atendida
                  </button>
                )}
              </div>
              <p className="mt-3 text-sm text-slate-700">{a.summary}</p>
              <pre className="code-block mt-3">{a.excerpt}</pre>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function QaAudit() {
  const { data, error, loading } = useApi<AuditRow[]>('/audit');
  return (
    <>
      <PageTitle
        title="QA y auditoría"
        description="Pruebas de carga y la bitácora de acciones sensibles: logins, vistas de datos personales, fusiones, segmentos y activaciones."
      />
      <section className="card mb-4">
        <CardHeader
          title="Prueba de carga con terminales simuladas"
          subtitle="Desde cualquier equipo de la red ZeroTier con el repositorio:"
        />
        <pre className="code-block">npm run sim -- --url http://IP_ZEROTIER --terminals 25 --minutes 5</pre>
        <p className="mt-3 text-sm text-slate-500">
          Los perfiles que genera quedan marcados como sintéticos. QA solo ve esos perfiles.
        </p>
      </section>
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <div className="card overflow-hidden p-0">
        <div className="px-5 pt-5">
          <CardHeader title="Bitácora de auditoría" />
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Acción</th>
                <th>Actor</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data && <SkeletonRows cols={4} />}
              {data?.map((r) => (
                <tr key={r.id}>
                  <td className="text-xs whitespace-nowrap text-slate-500">{dateTime(r.at)}</td>
                  <td>
                    <span className="badge-neutral font-mono">{r.action}</span>
                  </td>
                  <td className="text-xs">
                    {r.actor ? (
                      <>
                        {r.actor.email} <span className="text-slate-400">({r.actor.role})</span>
                      </>
                    ) : (
                      '–'
                    )}
                  </td>
                  <td className="font-mono text-xs text-slate-500">{r.ip ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data?.length === 0 && <EmptyState icon="clipboard" title="La bitácora está vacía" />}
      </div>
    </>
  );
}
