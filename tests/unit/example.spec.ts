import { describe, expect, test } from 'vitest';

import { feriadosPeru } from '@/utils/feriados';
import { distanciaMetros } from '@/utils/geo';

describe('feriadosPeru', () => {
  test('Semana Santa 2026 y 2027', () => {
    const f26 = feriadosPeru(2026).map((f) => f.fecha);
    expect(f26).toContain('2026-04-02');
    expect(f26).toContain('2026-04-03');
    const f27 = feriadosPeru(2027).map((f) => f.fecha);
    expect(f27).toContain('2027-03-25');
    expect(f27).toContain('2027-03-26');
  });
  test('16 feriados nacionales', () => {
    expect(feriadosPeru(2026)).toHaveLength(16);
  });
});

describe('distanciaMetros', () => {
  test('aprox. 111 m por 0.001° de latitud', () => {
    const d = distanciaMetros(-15.84, -70.02, -15.841, -70.02);
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(117);
  });
});
