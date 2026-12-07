/**
 * Cliente de la API real de Laravel. Las rutas son las que implementará el backend;
 * se activa con VITE_USAR_SIMULADO=false y VITE_API_URL=https://tu-dominio.
 */
import type { Agencia, Api, Configuracion, DiaConEnvio, Feriado, RespuestaEnvio, Sesion } from './types';
import { ApiError } from './types';

const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api/app';

async function pedir<T>(ruta: string, opciones: { metodo?: string; token?: string; cuerpo?: unknown } = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(BASE + ruta, {
      method: opciones.metodo ?? 'GET',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(opciones.token ? { Authorization: `Bearer ${opciones.token}` } : {}),
      },
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
    });
  } catch {
    throw new ApiError('Sin conexión con el servidor.', true);
  }
  if (r.status === 401 && opciones.token) {
    // Token inválido: el usuario fue desactivado o su sesión se cerró desde el panel.
    window.dispatchEvent(new CustomEvent('geo-sesion-vencida'));
    throw new ApiError('Tu sesión se cerró. Vuelve a ingresar.');
  }
  if (r.status === 204) return undefined as T;
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(datos.message ?? `Error del servidor (${r.status}).`, r.status >= 500);
  return datos as T;
}

export const httpApi: Api = {
  login: (usuario, password) => pedir<Sesion>('/login', { metodo: 'POST', cuerpo: { usuario, password } }),
  logout: (token) => pedir<void>('/logout', { metodo: 'POST', token }),
  configuracion: (token) => pedir<Configuracion>('/configuracion', { token }),
  enviarLocalizacion: (token, pos, tipo) =>
    pedir<RespuestaEnvio>('/envios', { metodo: 'POST', token, cuerpo: { ...pos, tipo } }),
  reportarFueraDeRango: (token, ts) => pedir<void>('/eventos/fuera-de-rango', { metodo: 'POST', token, cuerpo: { ts } }),
  misEnvios: (token, anio, mes) => pedir<DiaConEnvio[]>(`/mis-envios?anio=${anio}&mes=${mes}`, { token }),
  feriados: (token, anio) => pedir<Feriado[]>(`/feriados?anio=${anio}`, { token }),
  agencias: (token) => pedir<Agencia[]>('/agencias', { token }),
  fijarUbicacionAgencia: (token, id, pos) =>
    pedir<Agencia>(`/agencias/${id}/ubicacion`, { metodo: 'PUT', token, cuerpo: pos }),
};
