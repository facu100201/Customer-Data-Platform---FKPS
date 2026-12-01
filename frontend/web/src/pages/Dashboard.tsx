import { useState, type ReactElement } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART, ChartTooltip, axisProps, cursorFill, gridProps, valueAxisProps } from '../components/charts';
import { Alert, CardHeader, EmptyState, Icon, LiveDot, PageTitle, Stat } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';
import { useStream } from '../hooks/useStream';

type Overview = {
  customers: number;
  events24h: number;
  segments: number;
  terminalsOnline: number;
  /** null si el rol no puede revisar fusiones. */
  pendingMerges: number | null;
  /** true para QA: todo se calculó solo con perfiles sintéticos. */
  syntheticOnly?: boolean;
  eventsPerHour: { hour: string; count: number }[];
  eventsPerCategory: { category: string; count: number }[];
  clvDistribution: { bucket: string; count: number }[];
};

type LiveEvent = { customerId: string; name: string; terminalId?: string; at: string };

const CATEGORY_LABEL: Record<string, string> = {
  behavior: 'Comportamiento',
  transaction: 'Transacción',
  profile: 'Perfil',
  operational: 'Operativo',
};

const num = (v: number | undefined) => (v === undefined ? '–' : v.toLocaleString('es-MX'));
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

function ChartBox({ children, empty }: { children: ReactElement; empty: boolean }) {
  if (empty) {
    return (
      <EmptyState icon="activity" title="Sin datos todavía">
        Aparecerán en cuanto las terminales manden eventos.
      </EmptyState>
    );
  }
  return <ResponsiveContainer>{children}</ResponsiveContainer>;
}

export function Dashboard() {
  const { data, error, loading, reload } = useApi<Overview>('/stats/overview');
  const { allowed } = useAuth();
  const reviewsMerges = allowed('merges:review');
  const [live, setLive] = useState<LiveEvent[]>([]);

  useStream({ event: (d) => setLive((prev) => [d as LiveEvent, ...prev].slice(0, 15)) });

  const first = loading && !data;
  const perHour =
    data?.eventsPerHour.map((r) => ({
      ...r,
      label: `${new Date(r.hour).getHours().toString().padStart(2, '0')}:00`,
    })) ?? [];
  const perCategory =
    data?.eventsPerCategory.map((r) => ({ ...r, label: CATEGORY_LABEL[r.category] ?? r.category })) ?? [];
  const clv = data?.clvDistribution ?? [];

  return (
    <>
      <PageTitle
        title="Dashboard"
        description="Lo que está pasando en la plataforma en las últimas 24 horas."
      >
        <button className="btn-ghost" onClick={reload} disabled={loading}>
          <Icon name="refresh" className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </PageTitle>
      {error && (
        <Alert tone="error" className="mb-4">
          {error}
        </Alert>
      )}

      {data?.syntheticOnly && (
        <Alert tone="info" className="mb-4">
          Como QA, las cifras y gráficas de este tablero cuentan solo perfiles sintéticos.
        </Alert>
      )}

      <div
        className={`grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 ${reviewsMerges ? 'xl:grid-cols-5' : 'lg:grid-cols-4'}`}
      >
        <Stat label="Perfiles unificados" value={num(data?.customers)} icon="users" loading={first} />
        <Stat label="Eventos 24 h" value={num(data?.events24h)} icon="activity" tone="sky" loading={first} />
        <Stat label="Segmentos" value={num(data?.segments)} icon="layers" tone="violet" loading={first} />
        <Stat
          label="Terminales en línea"
          value={num(data?.terminalsOnline)}
          hint="heartbeat < 60 s"
          icon="server"
          tone="emerald"
          loading={first}
        />
        {reviewsMerges && (
          <Stat
            label="Merges por revisar"
            value={num(data?.pendingMerges ?? undefined)}
            icon="merge"
            tone={data?.pendingMerges ? 'amber' : 'slate'}
            loading={first}
          />
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <CardHeader title="Eventos por hora" subtitle="Últimas 24 horas, todas las terminales" />
          <div className="h-64">
            <ChartBox empty={!first && perHour.every((r) => r.count === 0)}>
              <AreaChart data={perHour} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="dash-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.primary} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={CHART.primary} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={24} />
                <YAxis {...valueAxisProps} width={44} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: CHART.axis, strokeWidth: 1 }} />
                <Area
                  dataKey="count"
                  name="Eventos"
                  type="monotone"
                  stroke={CHART.primary}
                  strokeWidth={2}
                  fill="url(#dash-area)"
                  activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ChartBox>
          </div>
        </section>

        <section className="card flex flex-col">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <LiveDot /> En vivo
              </span>
            }
            subtitle="Últimos eventos recibidos"
          />
          {live.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-8 text-center text-sm text-slate-400">
              Esperando eventos de las terminales…
            </p>
          ) : (
            <ul className="-mx-2 max-h-64 space-y-0.5 overflow-y-auto">
              {live.map((e, i) => (
                <li
                  key={`${e.at}-${i}`}
                  className="flex animate-fade-in items-center gap-3 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-mono text-slate-800">{e.name}</span>
                  <span className="badge-neutral font-mono">{e.terminalId ?? 'fuente'}</span>
                  <span className="text-slate-400 tabular-nums">{time(e.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <CardHeader title="Eventos por tipo de dato" subtitle="Últimas 24 horas" />
          <div className="h-56">
            <ChartBox empty={!first && perCategory.length === 0}>
              {/* Barras horizontales: los nombres de categoría son largos y no caben bajo columnas */}
              <BarChart
                data={perCategory}
                layout="vertical"
                margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke={CHART.grid} horizontal={false} />
                <XAxis type="number" {...valueAxisProps} />
                <YAxis type="category" dataKey="label" {...axisProps} width={104} />
                <Tooltip content={<ChartTooltip />} cursor={cursorFill} />
                <Bar
                  dataKey="count"
                  name="Eventos"
                  fill={CHART.primary}
                  maxBarSize={CHART.barSize}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ChartBox>
          </div>
        </section>

        <section className="card lg:col-span-2">
          <CardHeader title="Distribución de CLV" subtitle="Clientes por rango de valor de vida (MXN)" />
          <div className="h-56">
            <ChartBox empty={!first && clv.every((r) => r.count === 0)}>
              <BarChart data={clv} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="bucket" {...axisProps} />
                <YAxis {...valueAxisProps} width={44} />
                <Tooltip content={<ChartTooltip />} cursor={cursorFill} />
                <Bar
                  dataKey="count"
                  name="Clientes"
                  fill={CHART.primary}
                  maxBarSize={CHART.barSize}
                  radius={CHART.barRadius}
                />
              </BarChart>
            </ChartBox>
          </div>
        </section>
      </div>
    </>
  );
}
