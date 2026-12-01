import type { CdpEventInput, EventCategory } from '@cdp/shared';
import { useCallback, useEffect, useState } from 'react';
import { CardHeader, Icon, PageTitle } from '../components/ui';
import { api, errorText } from '../services/api';
import { flushQueue, pendingCount, sendOrQueue } from '../services/offlineQueue';
import { newVisitor, terminalId, visitorId } from '../services/terminal';

const ACTIONS: {
  label: string;
  category: EventCategory;
  name: string;
  properties?: CdpEventInput['properties'];
}[] = [
  { label: 'Ver página', category: 'behavior', name: 'page_view', properties: { path: '/inicio' } },
  { label: 'Abrir app', category: 'behavior', name: 'app_open' },
  {
    label: 'Ver tenis',
    category: 'behavior',
    name: 'product_view',
    properties: { sku: 'TEN-001', category: 'tenis' },
  },
  {
    label: 'Agregar al carrito',
    category: 'behavior',
    name: 'add_to_cart',
    properties: { sku: 'TEN-001', amount: 1299 },
  },
  { label: 'Abandonar carrito', category: 'behavior', name: 'cart_abandoned', properties: { amount: 1299 } },
  {
    label: 'Comprar $1,299',
    category: 'transaction',
    name: 'purchase',
    properties: { amount: 1299, sku: 'TEN-001' },
  },
  { label: 'Abrir ticket', category: 'operational', name: 'support_ticket', properties: { topic: 'envío' } },
];

const CATEGORY_DOT: Record<EventCategory, string> = {
  behavior: 'bg-sky-500',
  transaction: 'bg-emerald-500',
  profile: 'bg-violet-500',
  operational: 'bg-amber-500',
};

/**
 * Pantalla de dumb terminal: no calcula nada, solo genera puntos de contacto del cliente y los manda
 * al servidor. Si no hay red, quedan en IndexedDB hasta que vuelva.
 */
export function Terminal() {
  const tid = terminalId();
  const [visitor, setVisitor] = useState(visitorId);
  const [email, setEmail] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [pending, setPending] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);

  const note = (msg: string) =>
    setLog((l) => [`${new Date().toLocaleTimeString()} ${msg}`, ...l].slice(0, 20));

  const refreshBanner = useCallback(() => {
    api<{ banner: string }>(`/personalize/${encodeURIComponent(visitor)}`)
      .then((r) => setBanner(r.banner))
      .catch(() => setBanner(null));
  }, [visitor]);

  useEffect(() => {
    const beat = () =>
      api('/terminals/heartbeat', { method: 'POST', json: { terminalId: tid, label: tid } }).catch(
        () => undefined,
      );
    const sync = () =>
      flushQueue()
        .then((n) => n > 0 && note(`reenviados ${n} eventos de la cola offline`))
        .catch(() => undefined)
        .finally(() => void pendingCount().then(setPending));
    void beat();
    void sync();
    refreshBanner();
    const hb = setInterval(beat, 20_000);
    const fl = setInterval(sync, 30_000);
    window.addEventListener('online', sync);
    return () => {
      clearInterval(hb);
      clearInterval(fl);
      window.removeEventListener('online', sync);
    };
  }, [tid, refreshBanner]);

  const send = async (
    category: EventCategory,
    name: string,
    properties: CdpEventInput['properties'] = {},
    identify = false,
  ) => {
    const event: CdpEventInput = {
      eventId: crypto.randomUUID(),
      category,
      name,
      anonymousId: visitor,
      terminalId: tid,
      occurredAt: new Date().toISOString(),
      identifiers: identify && email ? { email } : {},
      context: { userAgent: navigator.userAgent },
      properties,
    };
    try {
      const r = await sendOrQueue(event);
      note(`${name} → ${r === 'sent' ? 'enviado' : 'en cola offline'}`);
      setPending(await pendingCount());
      refreshBanner();
    } catch (err) {
      note(`${name} rechazado: ${errorText(err)}`);
    }
  };

  return (
    <>
      <PageTitle
        title={`Terminal ${tid}`}
        description="Genera puntos de contacto de un cliente. Si se cae la red, los eventos esperan en este equipo y se reenvían solos."
      >
        <span className={pending > 0 ? 'badge-warning' : 'badge-success'}>
          {pending > 0 ? `${pending} en cola offline` : 'Sin pendientes'}
        </span>
        <button
          className="btn-ghost"
          onClick={() => {
            setVisitor(newVisitor());
            setEmail('');
            note('nuevo visitante anónimo');
          }}
        >
          <Icon name="refresh" className="h-4 w-4" />
          Nuevo visitante
        </button>
      </PageTitle>
      {banner && (
        <div className="mb-4 flex animate-fade-in items-center gap-3 rounded-(--radius-card) bg-linear-to-r from-brand-700 to-brand-500 px-5 py-4 text-white shadow-(--shadow-raised)">
          <Icon name="sparkles" className="h-5 w-5 text-brand-100" />
          <p className="font-medium">{banner}</p>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-5">
          <CardHeader
            title="Acciones del cliente"
            subtitle={
              <>
                Visitante <span className="font-mono">{visitor.slice(0, 18)}…</span>
              </>
            }
          />
          <div className="grid grid-cols-2 gap-2">
            {ACTIONS.map((a) => (
              <button
                key={a.name}
                className="btn-ghost justify-start"
                onClick={() => void send(a.category, a.name, a.properties, true)}
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${CATEGORY_DOT[a.category]}`}
                  aria-hidden="true"
                />
                {a.label}
              </button>
            ))}
          </div>
          <form
            className="border-t border-line pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              void send('profile', 'identify', {}, true);
            }}
          >
            <label htmlFor="terminal-email" className="label">
              Identificar al cliente
            </label>
            <div className="flex gap-2">
              <input
                id="terminal-email"
                className="input"
                type="email"
                placeholder="correo del cliente"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="btn-primary shrink-0" disabled={!email}>
                Identificar
              </button>
            </div>
          </form>
        </section>
        <section className="card flex flex-col">
          <CardHeader title="Bitácora de la terminal" subtitle="Últimas 20 acciones" />
          {log.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-8 text-sm text-slate-400">
              Aún no se ha enviado nada.
            </p>
          ) : (
            <ul className="code-block max-h-80 flex-1 space-y-1 overflow-y-auto">
              {log.map((l, i) => (
                <li
                  key={i}
                  className={
                    l.includes('rechazado') ? 'text-red-300' : l.includes('cola') ? 'text-amber-200' : ''
                  }
                >
                  {l}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
