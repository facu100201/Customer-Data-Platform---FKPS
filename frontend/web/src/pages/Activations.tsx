import { useState } from 'react';
import { Alert, CardHeader, EmptyState, Icon, PageTitle, SkeletonRows } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../hooks/useAuth';
import { api, errorText } from '../services/api';

type Activation = {
  id: string;
  destination: string;
  status: string;
  lastRun: string | null;
  lastResult: { audience: number } | null;
  config: Record<string, unknown>;
  segment: { name: string };
};
type Segment = { id: string; name: string };
type Notice = { text: string; error: boolean };

const DESTINATIONS: Record<string, string> = {
  email_mock: 'Email (simulado tipo HubSpot)',
  ads_mock: 'Ads (simulado tipo Meta/Google)',
  web_personalization: 'Banner en la web/terminal',
  webhook: 'Webhook (simulado)',
};

export function Activations() {
  const { allowed } = useAuth();
  const { data, error, loading, reload } = useApi<Activation[]>('/activations');
  const segments = useApi<Segment[]>('/segments');
  const [segmentId, setSegmentId] = useState('');
  const [destination, setDestination] = useState('web_personalization');
  const [banner, setBanner] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [creating, setCreating] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const canWrite = allowed('activations:write');

  const create = async () => {
    setCreating(true);
    setNotice(null);
    try {
      await api('/activations', {
        method: 'POST',
        json: {
          segmentId,
          destination,
          config: destination === 'web_personalization' && banner.trim() ? { banner: banner.trim() } : {},
        },
      });
      setNotice({ text: 'Activación creada.', error: false });
      setSegmentId('');
      setBanner('');
      reload();
    } catch (err) {
      setNotice({ text: errorText(err), error: true });
    } finally {
      setCreating(false);
    }
  };

  const run = async (a: Activation) => {
    setRunningId(a.id);
    setNotice(null);
    try {
      const r = await api<{ lastResult: { audience: number } | null }>(`/activations/${a.id}/run`, {
        method: 'POST',
      });
      setNotice({
        text: `«${a.segment.name}» enviado a ${DESTINATIONS[a.destination] ?? a.destination}: ${r.lastResult?.audience ?? 0} perfiles.`,
        error: false,
      });
    } catch (err) {
      setNotice({ text: errorText(err), error: true });
    } finally {
      setRunningId(null);
      reload();
    }
  };

  return (
    <>
      <PageTitle
        title="Activaciones"
        description="El CDP decide a quién y qué enviar. Los destinos de este proyecto son simulados: el resultado queda registrado, pero no se conecta con servicios externos."
      >
        {!canWrite && <span className="badge-neutral">Solo lectura</span>}
      </PageTitle>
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
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className={`card overflow-hidden p-0 ${canWrite ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Segmento</th>
                  <th>Destino</th>
                  <th>Última ejecución</th>
                  {canWrite && <th />}
                </tr>
              </thead>
              <tbody>
                {loading && !data && <SkeletonRows cols={canWrite ? 4 : 3} rows={3} />}
                {data?.map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.segment.name}</td>
                    <td>
                      <span className="badge-brand">{DESTINATIONS[a.destination] ?? a.destination}</span>
                    </td>
                    <td className="text-xs text-slate-500">
                      {a.lastRun ? (
                        <>
                          {new Date(a.lastRun).toLocaleString('es-MX', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                          <span className="block font-medium text-slate-700 tabular-nums">
                            {a.lastResult?.audience ?? 0} perfiles
                          </span>
                        </>
                      ) : (
                        'nunca'
                      )}
                    </td>
                    {canWrite && (
                      <td className="text-right">
                        <button
                          className="btn-ghost btn-sm"
                          disabled={runningId === a.id}
                          onClick={() => void run(a)}
                        >
                          <Icon name="send" className="h-3.5 w-3.5" />
                          {runningId === a.id ? 'Ejecutando…' : 'Ejecutar'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data?.length === 0 && (
            <EmptyState icon="send" title="Aún no hay activaciones">
              {canWrite
                ? 'Crea la primera con el formulario: elige un segmento y a dónde mandarlo.'
                : 'Cuando alguien con permiso cree una, aparecerá aquí.'}
            </EmptyState>
          )}
        </div>

        {canWrite && (
          <section className="card">
            <CardHeader title="Nueva activación" subtitle="Conecta un segmento con un destino." />
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void create();
              }}
            >
              <div>
                <label htmlFor="act-segment" className="label">
                  Segmento
                </label>
                <select
                  id="act-segment"
                  className="input"
                  value={segmentId}
                  onChange={(e) => setSegmentId(e.target.value)}
                >
                  <option value="">Elige un segmento</option>
                  {segments.data?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {segments.data?.length === 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Primero crea un segmento en la sección Segmentos.
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="act-destination" className="label">
                  Destino
                </label>
                <select
                  id="act-destination"
                  className="input"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                >
                  {Object.entries(DESTINATIONS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              {destination === 'web_personalization' && (
                <div>
                  <label htmlFor="act-banner" className="label">
                    Texto del banner
                  </label>
                  <input
                    id="act-banner"
                    className="input"
                    placeholder="p. ej. 15% en tu próxima compra"
                    maxLength={200}
                    value={banner}
                    onChange={(e) => setBanner(e.target.value)}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Si lo dejas vacío, la terminal muestra el mensaje de bienvenida.
                  </p>
                </div>
              )}
              <button className="btn-primary w-full" disabled={!segmentId || creating}>
                <Icon name="plus" className="h-4 w-4" />
                {creating ? 'Creando…' : 'Crear activación'}
              </button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
