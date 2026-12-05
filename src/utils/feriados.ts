import { fechaISO } from './fechas';

import type { Feriado } from '@/services/types';

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher). */
function domingoDePascua(anio: number): Date {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(anio, mes - 1, dia);
}

/**
 * Feriados nacionales de Perú. En producción la lista la entrega Laravel
 * (módulo Feriados, editable por el Administrador); esto se usa en el modo simulado.
 */
export function feriadosPeru(anio: number): Feriado[] {
  const fijos: [number, number, string][] = [
    [1, 1, 'Año Nuevo'],
    [5, 1, 'Día del Trabajo'],
    [6, 7, 'Batalla de Arica y Día de la Bandera'],
    [6, 29, 'San Pedro y San Pablo'],
    [7, 23, 'Día de la Fuerza Aérea del Perú'],
    [7, 28, 'Fiestas Patrias'],
    [7, 29, 'Fiestas Patrias'],
    [8, 6, 'Batalla de Junín'],
    [8, 30, 'Santa Rosa de Lima'],
    [10, 8, 'Combate de Angamos'],
    [11, 1, 'Todos los Santos'],
    [12, 8, 'Inmaculada Concepción'],
    [12, 9, 'Batalla de Ayacucho'],
    [12, 25, 'Navidad'],
  ];
  const lista: Feriado[] = fijos.map(([m, d, nombre]) => ({ fecha: fechaISO(new Date(anio, m - 1, d)), nombre }));
  const pascua = domingoDePascua(anio);
  const jueves = new Date(pascua);
  jueves.setDate(pascua.getDate() - 3);
  const viernes = new Date(pascua);
  viernes.setDate(pascua.getDate() - 2);
  lista.push({ fecha: fechaISO(jueves), nombre: 'Jueves Santo' }, { fecha: fechaISO(viernes), nombre: 'Viernes Santo' });
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
