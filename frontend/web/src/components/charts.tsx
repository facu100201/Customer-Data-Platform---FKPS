/*
 * Estilo común de las gráficas (Recharts): marcas finas, cuadrícula sólida de 1 px casi invisible,
 * barras de máximo 24 px con 4 px de radio en la punta y un tooltip con tokens de texto, nunca con el
 * color de la serie.
 */

// Colores validados con el script de la skill dataviz (validate_palette.js, modo claro): el teal y el
// índigo pasan croma, separación para daltonismo y contraste ≥ 3:1. El gris de referencia queda en
// 3.19:1 y siempre va con leyenda y tabla.
export const CHART = {
  /** Serie principal (teal de la marca, con más croma que el de la interfaz). */
  primary: '#0b8f80',
  /** Segunda serie al comparar (escenario A). */
  secondary: '#6366f1',
  /** Línea base o "valores por defecto". */
  baseline: '#8391a7',
  grid: '#eef0f3',
  axis: '#64748b',
  barSize: 24,
  barRadius: [4, 4, 0, 0] as [number, number, number, number],
} as const;

export const axisProps = {
  fontSize: 11,
  tick: { fill: CHART.axis },
  tickLine: false,
  axisLine: false,
} as const;

/** Eje de valores: números con separador de miles (6,000, no 6000). */
export const valueAxisProps = {
  ...axisProps,
  allowDecimals: false,
  tickFormatter: (v: number) => v.toLocaleString('es-MX'),
} as const;

export const gridProps = { stroke: CHART.grid, vertical: false } as const;

export const cursorFill = { fill: 'rgb(15 23 42 / 0.04)' };

type TooltipEntry = {
  name?: string | number;
  value?: number | string | readonly (number | string)[];
  color?: string;
};

/** Tooltip de las gráficas. Recharts le inyecta `active`, `payload` y `label`. */
export function ChartTooltip({
  active,
  payload,
  label,
  format = (v) => v.toLocaleString('es-MX'),
}: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
  format?: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-(--shadow-raised)">
      {label !== undefined && <p className="mb-1 font-medium text-slate-900">{label}</p>}
      <ul className="space-y-0.5">
        {payload.map((p) => (
          <li key={String(p.name)} className="flex items-center gap-2 text-slate-600">
            <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} aria-hidden="true" />
            <span>{p.name}</span>
            <span className="ml-auto pl-3 font-medium text-slate-900 tabular-nums">
              {typeof p.value === 'number' ? format(p.value) : String(p.value ?? '–')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
