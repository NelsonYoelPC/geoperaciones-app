/**
 * Servidor simulado: imita la futura API de Laravel guardando todo en el
 * almacenamiento local del navegador/celular. Solo para desarrollo y pruebas.
 */
import type { Agencia, Api, Configuracion, DiaConEnvio, Posicion, Sesion, TipoEnvio, Usuario } from '../types';
import { ApiError } from '../types';

import agenciasBase from '@/data/agencias.json';
import { fechaISO, horaCorta } from '@/utils/fechas';
import { feriadosPeru } from '@/utils/feriados';
import { distanciaMetros } from '@/utils/geo';


interface UsuarioMock extends Usuario {
  password: string;
}

const USUARIOS: UsuarioMock[] = [
  {
    id: 1, nombre: 'Juan Pérez (Regional)', usuario: 'regional', password: '123456',
    perfil: 'supervisor_regional', puede_enviar_localizacion: true, puede_fijar_ubicacion: false, fecha_alta: '2026-11-01',
  },
  {
    id: 2, nombre: 'María Quispe (Centralizado)', usuario: 'central', password: '123456',
    perfil: 'supervisor_centralizado', puede_enviar_localizacion: true, puede_fijar_ubicacion: false, fecha_alta: '2026-11-01',
  },
  {
    id: 3, nombre: 'Administrador', usuario: 'admin', password: 'admin123',
    perfil: 'administrador', puede_enviar_localizacion: false, puede_fijar_ubicacion: true, fecha_alta: '2026-11-01',
  },
];

/** Registro interno, como lo guardaría Laravel. El supervisor nunca ve en_rango ni distancia. */
interface RegistroMock {
  usuarioId: number;
  tipo: TipoEnvio | 'fuera_de_rango';
  ts: number;
  lat?: number;
  lng?: number;
  precision?: number;
  agenciaId?: number;
  distancia?: number;
  en_rango?: boolean;
}

const K_REGISTROS = 'mock_registros';
const K_AGENCIAS = 'mock_agencias_override';
const K_INTERVALO = 'mock_intervalo_minutos';

const leer = <T>(k: string, def: T): T => JSON.parse(localStorage.getItem(k) ?? 'null') ?? def;
const guardar = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const espera = () => new Promise((r) => setTimeout(r, 300 + Math.random() * 400));

function usuarioDeToken(token: string): UsuarioMock {
  const u = USUARIOS.find((x) => `mock-token-${x.id}` === token);
  if (!u) throw new ApiError('Sesión no válida. Vuelve a iniciar sesión.');
  return u;
}

function todasLasAgencias(): Agencia[] {
  const cambios = leer<Record<number, { lat: number; lng: number }>>(K_AGENCIAS, {});
  return (agenciasBase as Agencia[]).map((a) => (cambios[a.id] ? { ...a, ...cambios[a.id] } : a));
}

function agenciaMasCercana(lat: number, lng: number) {
  let mejor = { agencia: todasLasAgencias()[0], distancia: Infinity };
  for (const a of todasLasAgencias()) {
    const d = distanciaMetros(lat, lng, a.lat, a.lng);
    if (d < mejor.distancia) mejor = { agencia: a, distancia: d };
  }
  return mejor;
}

function registrar(r: RegistroMock) {
  const lista = leer<RegistroMock[]>(K_REGISTROS, []);
  lista.push(r);
  guardar(K_REGISTROS, lista);
}

/** Para la pantalla de diagnóstico (modo prueba). */
export const mockHerramientas = {
  registros: (): RegistroMock[] => leer<RegistroMock[]>(K_REGISTROS, []),
  borrarRegistros: (): void => localStorage.removeItem(K_REGISTROS),
  intervalo: (): number => leer<number>(K_INTERVALO, 60),
  fijarIntervalo: (min: number): void => guardar(K_INTERVALO, min),
};

export const mockApi: Api = {
  async login(usuario, password) {
    await espera();
    const u = USUARIOS.find((x) => x.usuario === usuario.trim().toLowerCase() && x.password === password);
    if (!u) throw new ApiError('Usuario o contraseña incorrectos.');
     
    const { password: _omit, ...publico } = u;
    return { token: `mock-token-${u.id}`, usuario: publico } satisfies Sesion;
  },

  async logout() {
    await espera();
  },

  async configuracion(token) {
    usuarioDeToken(token);
    return { hora_fin: '18:00', intervalo_minutos: mockHerramientas.intervalo(), dias_laborables: [1, 2, 3, 4, 5, 6] } satisfies Configuracion;
  },

  async enviarLocalizacion(token, pos: Posicion, tipo) {
    await espera();
    const u = usuarioDeToken(token);
    if (!u.puede_enviar_localizacion) throw new ApiError('Tu perfil no tiene permiso para enviar localización.');
    const { agencia, distancia } = agenciaMasCercana(pos.lat, pos.lng);
    registrar({
      usuarioId: u.id, tipo, ts: pos.ts, lat: pos.lat, lng: pos.lng, precision: pos.precision,
      agenciaId: agencia.id, distancia: Math.round(distancia), en_rango: distancia <= agencia.radio,
    });
    return { ok: true, agencia: { id: agencia.id, lat: agencia.lat, lng: agencia.lng, radio: agencia.radio } };
  },

  async reportarFueraDeRango(token, ts) {
    await espera();
    registrar({ usuarioId: usuarioDeToken(token).id, tipo: 'fuera_de_rango', ts });
  },

  async misEnvios(token, anio, mes) {
    await espera();
    const u = usuarioDeToken(token);
    const porDia = new Map<string, number>();
    for (const r of leer<RegistroMock[]>(K_REGISTROS, [])) {
      if (r.usuarioId !== u.id || r.tipo !== 'manual') continue;
      const d = new Date(r.ts);
      if (d.getFullYear() !== anio || d.getMonth() + 1 !== mes) continue;
      const f = fechaISO(d);
      if (!porDia.has(f) || r.ts < porDia.get(f)!) porDia.set(f, r.ts);
    }
    return [...porDia].map(([fecha, ts]) => ({ fecha, primer_envio: horaCorta(ts) }) satisfies DiaConEnvio);
  },

  async feriados(token, anio) {
    usuarioDeToken(token);
    return feriadosPeru(anio);
  },

  async agencias(token) {
    await espera();
    usuarioDeToken(token);
    return todasLasAgencias();
  },

  async fijarUbicacionAgencia(token, agenciaId, pos) {
    await espera();
    const u = usuarioDeToken(token);
    if (!u.puede_fijar_ubicacion) throw new ApiError('Solo el Administrador puede fijar ubicaciones.');
    const cambios = leer<Record<number, { lat: number; lng: number }>>(K_AGENCIAS, {});
    cambios[agenciaId] = { lat: pos.lat, lng: pos.lng };
    guardar(K_AGENCIAS, cambios);
    const a = todasLasAgencias().find((x) => x.id === agenciaId);
    if (!a) throw new ApiError('Agencia no encontrada.');
    return a;
  },
};
