import { CHURN_RISK_THRESHOLD } from '@cdp/engine';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert, CardHeader, EmptyState, Icon, PageTitle, SkeletonRows } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';

type Identity = { type: string; valueMasked: string; confidence?: string; source?: string };
type CustomerRow = {
  id: string;
  clv: string | null;
  churnScore: string | null;
  lastSeen: string;
  synthetic: boolean;
  identities: Identity[];
};
type CustomerDetail = CustomerRow & {
  traits: Record<string, unknown>;
  aggregates: Record<string, number | null>;
  firstSeen: string;
  events: { id: string; name: string; category: string; occurredAt: string; terminalId: string | null }[];
  memberships: { segment: { id: string; name: string } }[];
};

const PAGE_SIZE = 25;

const CATEGORY_LABEL: Record<string, string> = {
  behavior: 'Comportamiento',
  transaction: 'Transacción',
  profile: 'Perfil',
  operational: 'Operativo',
};

const money = (v: string | number | null) =>
  v === null ? '–' : Number(v).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

/** Riesgo de churn como insignia: el color acompaña al porcentaje y a la palabra, nunca va solo. */
function ChurnBadge({ score }: { score: string | null }) {
  if (score === null) return <span className="text-slate-400">–</span>;
  const v = Number(score);
  const pct = `${Math.round(v * 100)}%`;
  if (v >= CHURN_RISK_THRESHOLD) return <span className="badge-danger tabular-nums">{pct} · alto</span>;
  if (v >= 0.4) return <span className="badge-warning tabular-nums">{pct} · medio</span>;
  return <span className="badge-success tabular-nums">{pct} · bajo</span>;
}

export function Customers() {
  const { user, allowed } = useAuth();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('lastSeen');
  const { data, error, loading } = useApi<{ total: number; pageSize?: number; items: CustomerRow[] }>(
    `/customers?page=${page}&sort=${sort}`,
  );
  const pageSize = data?.pageSize ?? PAGE_SIZE;
  const pages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;

  return (
    <>
      <PageTitle
        title="Clientes 360"
        description="Perfiles unificados a partir de los eventos de todas las terminales."
      >
        {user?.role === 'qa' && <span className="badge-brand">Solo perfiles sintéticos</span>}
        {!allowed('customers:read_pii') && <span className="badge-neutral">Datos personales ocultos</span>}
        <label className="flex items-center gap-2 text-sm text-slate-500">
          Ordenar
          <select
            className="input w-auto"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Ordenar por"
          >
            <option value="lastSeen">Más recientes</option>
            <option value="clv">Mayor CLV</option>
            <option value="churnScore">Mayor riesgo de churn</option>
          </select>
        </label>
      </PageTitle>
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Perfil</th>
                <th>Identidades</th>
                <th className="text-right">CLV</th>
                <th>Churn</th>
                <th>Última actividad</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data && <SkeletonRows cols={5} />}
              {data?.items.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap">
                    <Link
                      className="font-mono font-medium text-brand-700 hover:text-brand-800 hover:underline"
                      to={`/clientes/${c.id}`}
                    >
                      {c.id.slice(0, 8)}
                    </Link>
                    {c.synthetic && <span className="badge-neutral ml-2">sintético</span>}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {c.identities.map((i) => (
                        <span key={`${i.type}-${i.valueMasked}`} className="badge-neutral font-normal">
                          <span className="text-slate-400">{i.type}</span> {i.valueMasked}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="text-right whitespace-nowrap tabular-nums">{money(c.clv)}</td>
                  <td>
                    <ChurnBadge score={c.churnScore} />
                  </td>
                  <td className="text-xs whitespace-nowrap text-slate-500">{dateTime(c.lastSeen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data?.items.length === 0 && (
          <EmptyState icon="users" title="Aún no hay perfiles">
            Genera eventos desde una terminal o con el simulador de terminales.
          </EmptyState>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
          <p className="text-slate-500">
            {data ? (
              <>
                <span className="font-medium text-slate-700 tabular-nums">
                  {data.total.toLocaleString('es-MX')}
                </span>{' '}
                perfiles · página {page} de {pages}
              </>
            ) : (
              'Cargando…'
            )}
          </p>
          <div className="flex gap-2">
            <button className="btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              <Icon name="chevronLeft" className="h-3.5 w-3.5" />
              Anterior
            </button>
            <button
              className="btn-ghost btn-sm"
              disabled={!data || page * pageSize >= data.total}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
              <Icon name="chevronRight" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export function CustomerProfile() {
  const { id } = useParams();
  const { data, error } = useApi<CustomerDetail>(id ? `/customers/${id}` : null);
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) {
    return (
      <div className="space-y-4" aria-busy="true">
        <span className="skeleton block h-8 w-56" />
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton block h-40 rounded-(--radius-card)" />
          ))}
        </div>
      </div>
    );
  }

  const extra = Object.entries(data.aggregates).filter(([k]) => k !== 'clv' && k !== 'churn_score');

  return (
    <>
      <Link
        to="/clientes"
        className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
      >
        <Icon name="chevronLeft" className="h-4 w-4" />
        Clientes 360
      </Link>
      <PageTitle
        title={`Perfil ${data.id.slice(0, 8)}`}
        description={`Visto por primera vez el ${dateTime(data.firstSeen)} · última actividad ${dateTime(data.lastSeen)}`}
      >
        {data.synthetic && <span className="badge-neutral">sintético</span>}
      </PageTitle>

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <div className="card">
          <p className="text-xs font-medium text-slate-500">Valor de vida (CLV)</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{money(data.clv)}</p>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-500">Riesgo de churn</p>
          <p className="mt-2">
            <ChurnBadge score={data.churnScore} />
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="card">
          <CardHeader title="Identidades unificadas" />
          <ul className="space-y-2 text-sm">
            {data.identities.map((i) => (
              <li key={`${i.type}-${i.valueMasked}`} className="flex items-center justify-between gap-2">
                <span className="text-slate-500">{i.type}</span>
                <span className="truncate font-mono text-xs">{i.valueMasked}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Segmentos
          </h3>
          {data.memberships.length === 0 ? (
            <p className="text-sm text-slate-400">Ninguno</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {data.memberships.map((m) => (
                <span key={m.segment.id} className="badge-brand">
                  {m.segment.name}
                </span>
              ))}
            </div>
          )}
        </section>
        <section className="card">
          <CardHeader title="Indicadores" />
          {extra.length === 0 ? (
            <p className="text-sm text-slate-400">Sin indicadores calculados.</p>
          ) : (
            <dl className="divide-y divide-line-soft text-sm">
              {extra.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2 py-1.5">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-medium tabular-nums">{v ?? '–'}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <section className="card min-w-0">
          <CardHeader title="Traits" />
          <pre className="code-block max-h-64">{JSON.stringify(data.traits, null, 2)}</pre>
        </section>
      </div>

      <section className="card mt-4 overflow-hidden p-0">
        <div className="px-5 pt-5">
          <CardHeader title="Línea de tiempo" subtitle="Últimos 100 eventos del perfil" />
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Evento</th>
                <th>Tipo</th>
                <th>Terminal</th>
              </tr>
            </thead>
            <tbody>
              {data.events.map((e) => (
                <tr key={e.id}>
                  <td className="text-xs whitespace-nowrap text-slate-500">{dateTime(e.occurredAt)}</td>
                  <td className="font-mono text-xs">{e.name}</td>
                  <td>
                    <span className="badge-neutral">{CATEGORY_LABEL[e.category] ?? e.category}</span>
                  </td>
                  <td className="font-mono text-xs text-slate-500">{e.terminalId ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.events.length === 0 && <EmptyState title="Sin eventos registrados" />}
      </section>
    </>
  );
}
