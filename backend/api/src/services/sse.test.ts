import { describe, expect, it } from 'vitest';
import { canReceive, type StreamMessage } from './sse';

const event = (synthetic: boolean): StreamMessage => ({
  type: 'event',
  synthetic,
  data: { customerId: 'c1', name: 'purchase', at: '2026-11-30T00:00:00.000Z' },
});
const merge = (synthetic: boolean): StreamMessage => ({
  type: 'merge',
  synthetic,
  data: { winnerId: 'a', loserId: 'b', status: 'auto' },
});
const alert: StreamMessage = { type: 'alert', data: { id: 'x', severity: 'high', summary: 's' } };
const terminal: StreamMessage = { type: 'terminal', data: { id: 't-01', at: '2026-11-30T00:00:00.000Z' } };

describe('canal en vivo · qué recibe cada rol', () => {
  it('QA solo recibe eventos y fusiones de perfiles sintéticos', () => {
    expect(canReceive('qa', event(true))).toBe(true);
    expect(canReceive('qa', event(false))).toBe(false);
    expect(canReceive('qa', merge(true))).toBe(true);
    expect(canReceive('qa', merge(false))).toBe(false);
  });

  it('los demás roles con permiso reciben perfiles reales', () => {
    for (const role of ['usuario', 'admin', 'superusuario'] as const) {
      expect(canReceive(role, event(false))).toBe(true);
    }
  });

  it('las alertas solo llegan a quien tiene security:read', () => {
    expect(canReceive('usuario', alert)).toBe(false);
    expect(canReceive('qa', alert)).toBe(false);
    expect(canReceive('admin', alert)).toBe(true);
    expect(canReceive('superusuario', alert)).toBe(true);
  });

  it('el estado de las terminales llega a todos los roles (terminals:read)', () => {
    for (const role of ['usuario', 'qa', 'admin', 'superusuario'] as const) {
      expect(canReceive(role, terminal)).toBe(true);
    }
  });
});
