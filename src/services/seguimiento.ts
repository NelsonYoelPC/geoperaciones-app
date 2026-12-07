/**
 * Lógica del Envío de Localización y del seguimiento durante la jornada.
 *
 * - "Enviar Localización" (manual): toma el GPS, lo envía y el servidor responde con la
 *   geocerca de la agencia más cercana.
 * - Desde ahí, mientras la sesión esté activa (aunque cambie de app o bloquee la pantalla),
 *   se envía la ubicación cada `intervalo_minutos` (60) solo si está dentro del radio.
 * - Si sale del radio: un único aviso "fuera de rango" sin coordenadas y deja de enviar.
 * - Si vuelve al radio: envía la ubicación y retoma los envíos periódicos.
 * - A la hora de fin (18:00) se detiene todo.
 * - Sin internet: los envíos se guardan en cola y se mandan al volver la conexión.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Network } from '@capacitor/network';
import { Preferences } from '@capacitor/preferences';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { reactive } from 'vue';


import { api } from './api';
import { log } from './diagnostico';
import { sesion } from './sesion';
import type { AgenciaGeocerca, Configuracion, Posicion, TipoEnvio } from './types';
import { ApiError } from './types';

import { fechaISO, minutosAhora, minutosDeHora } from '@/utils/fechas';
import { distanciaMetros } from '@/utils/geo';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

/** Lecturas con peor precisión que esto no se usan para decidir si salió del radio. */
const PRECISION_MAXIMA_M = 100;
/** Lecturas fuera seguidas necesarias para considerar que salió (evita saltos del GPS). */
const LECTURAS_FUERA_PARA_SALIR = 2;
const REVISION_CADA_MS = 60_000;

interface EstadoJornada {
  fecha: string;
  /** null mientras el primer envío espera conexión. */
  agencia: AgenciaGeocerca | null;
  dentro: boolean;
  ultimoEnvio: number;
}

interface Pendiente {
  tipo: TipoEnvio | 'fuera_de_rango';
  pos?: Posicion;
  ts: number;
}

/** Estado observable por las pantallas (el supervisor solo ve "Enviado a las …"). */
export const seguimiento = reactive({
  activo: false,
  enviando: false,
  /** Hora (ms) del último envío manual de hoy. */
  ultimoEnvioManual: null as number | null,
  pendientes: 0,
  jornada: null as EstadoJornada | null,
  ultimaPosicion: null as Posicion | null,
  config: null as Configuracion | null,
});

let watcherId: string | null = null;
let temporizador: ReturnType<typeof setInterval> | null = null;
let lecturasFuera = 0;
let enviandoCola = false;

// ---------- persistencia ----------
const leer = async <T>(k: string): Promise<T | null> => {
  const { value } = await Preferences.get({ key: k });
  return value ? (JSON.parse(value) as T) : null;
};
const escribir = (k: string, v: unknown) => Preferences.set({ key: k, value: JSON.stringify(v) });

async function guardarJornada() {
  await escribir('jornada', seguimiento.jornada);
}

async function cola(): Promise<Pendiente[]> {
  return (await leer<Pendiente[]>('pendientes')) ?? [];
}

async function encolar(p: Pendiente) {
  const lista = await cola();
  lista.push(p);
  await escribir('pendientes', lista);
  seguimiento.pendientes = lista.length;
  log(`Sin conexión: "${p.tipo}" guardado en cola (${lista.length} pendientes)`);
}

// ---------- utilidades ----------
function token(): string {
  if (!sesion.value) throw new ApiError('No hay sesión activa.');
  return sesion.value.token;
}

/** Vuelve a leer la configuración del servidor (hora de fin, intervalo, días laborables). */
export function refrescarConfiguracion(): Promise<Configuracion> {
  return configuracion();
}

async function configuracion(): Promise<Configuracion> {
  try {
    seguimiento.config = await api.configuracion(token());
    await escribir('config', seguimiento.config);
  } catch {
    seguimiento.config = (await leer<Configuracion>('config')) ?? {
      hora_fin: '18:00',
      intervalo_minutos: 60,
      dias_laborables: [1, 2, 3, 4, 5, 6],
    };
  }
  return seguimiento.config;
}

function jornadaTerminada(c: Configuracion): boolean {
  return minutosAhora() >= minutosDeHora(c.hora_fin);
}

async function asegurarPermisos() {
  if (!Capacitor.isNativePlatform()) return;
  let p = await Geolocation.checkPermissions();
  if (p.location !== 'granted') p = await Geolocation.requestPermissions({ permissions: ['location'] });
  if (p.location !== 'granted') {
    throw new ApiError('Necesitamos el permiso de ubicación. Actívalo en Ajustes > Apps > GeOperaciones > Permisos.');
  }
  // Android 13+: permiso para mostrar la notificación "GeOperaciones – sesión activa".
  const n = await LocalNotifications.checkPermissions();
  if (n.display !== 'granted') await LocalNotifications.requestPermissions();
}

export async function posicionActual(): Promise<Posicion> {
  await asegurarPermisos();
  try {
    const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    return { lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy), ts: Date.now() };
  } catch {
    throw new ApiError('No se pudo obtener la ubicación. Verifica que el GPS esté encendido e inténtalo de nuevo.');
  }
}

/** Envía al servidor o, si no hay conexión, lo deja en cola. Devuelve la respuesta si llegó. */
async function enviarOEncolar(p: Pendiente) {
  try {
    if (p.tipo === 'fuera_de_rango') {
      await api.reportarFueraDeRango(token(), p.ts);
      return null;
    }
    return await api.enviarLocalizacion(token(), p.pos!, p.tipo);
  } catch (e) {
    if (e instanceof ApiError && e.sinConexion) {
      await encolar(p);
      return null;
    }
    throw e;
  }
}

export async function enviarCola(): Promise<void> {
  if (enviandoCola || !sesion.value) return;
  enviandoCola = true;
  try {
    const lista = await cola();
    while (lista.length) {
      const p = lista[0];
      try {
        const r =
          p.tipo === 'fuera_de_rango'
            ? await api.reportarFueraDeRango(token(), p.ts)
            : await api.enviarLocalizacion(token(), p.pos!, p.tipo);
        if (r && seguimiento.jornada && !seguimiento.jornada.agencia) {
          seguimiento.jornada.agencia = r.agencia;
          await guardarJornada();
        }
        log(`Cola: "${p.tipo}" enviado`);
      } catch (e) {
        if (e instanceof ApiError && e.sinConexion) break;
        log(`Cola: "${p.tipo}" descartado (${(e as Error).message})`);
      }
      lista.shift();
      await escribir('pendientes', lista);
    }
    seguimiento.pendientes = lista.length;
  } finally {
    enviandoCola = false;
  }
}

// ---------- lógica de la geocerca ----------
async function procesarPosicion(pos: Posicion) {
  seguimiento.ultimaPosicion = pos;
  const j = seguimiento.jornada;
  if (!j?.agencia) return;
  if (seguimiento.config && jornadaTerminada(seguimiento.config)) return detener('fin de jornada');
  if (pos.precision > PRECISION_MAXIMA_M) return log(`Lectura imprecisa ignorada (±${pos.precision} m)`);

  const d = distanciaMetros(pos.lat, pos.lng, j.agencia.lat, j.agencia.lng);
  const fuera = d - Math.min(pos.precision, 30) > j.agencia.radio;
  log(`GPS: ${Math.round(d)} m de la agencia (radio ${j.agencia.radio} m, ±${pos.precision} m)`);

  if (j.dentro && fuera) {
    lecturasFuera++;
    if (lecturasFuera < LECTURAS_FUERA_PARA_SALIR) return;
    j.dentro = false;
    await guardarJornada();
    log('Salió del radio → aviso "fuera de rango" y se pausan los envíos');
    await enviarOEncolar({ tipo: 'fuera_de_rango', ts: pos.ts });
  } else if (!j.dentro && !fuera) {
    lecturasFuera = 0;
    j.dentro = true;
    j.ultimoEnvio = Date.now();
    await guardarJornada();
    log('Volvió al radio → se envía la ubicación y se retoman los envíos');
    await enviarOEncolar({ tipo: 'regreso', pos, ts: pos.ts });
  } else if (!fuera) {
    lecturasFuera = 0;
  }
}

/** Se ejecuta cada minuto: fin de jornada, envío periódico y cola pendiente. */
async function revisar() {
  const j = seguimiento.jornada;
  const c = seguimiento.config;
  if (!j || !c) return;
  if (jornadaTerminada(c) || j.fecha !== fechaISO()) return detener('fin de jornada');
  await enviarCola();
  if (!j.dentro || Date.now() - j.ultimoEnvio < c.intervalo_minutos * 60_000) return;

  let pos = seguimiento.ultimaPosicion;
  try {
    pos = await posicionActual();
  } catch {
    log('No se pudo leer el GPS para el envío periódico; se usa la última lectura');
  }
  if (!pos) return;
  await procesarPosicion(pos);
  if (!seguimiento.jornada?.dentro) return;
  seguimiento.jornada.ultimoEnvio = Date.now();
  await guardarJornada();
  log('Envío automático');
  await enviarOEncolar({ tipo: 'automatico', pos: { ...pos, ts: Date.now() }, ts: Date.now() });
}

async function iniciarVigilancia() {
  if (watcherId) return;
  lecturasFuera = 0;
  if (Capacitor.isNativePlatform()) {
    watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: 'GeOperaciones – sesión activa',
        backgroundMessage: 'Toca para abrir la app.',
        requestPermissions: true,
        stale: false,
        distanceFilter: 20,
      },
      (loc, error) => {
        if (error) return log(`GPS error: ${error.code ?? ''} ${error.message}`);
        if (loc) void procesarPosicion({ lat: loc.latitude, lng: loc.longitude, precision: Math.round(loc.accuracy), ts: loc.time ?? Date.now() });
      },
    );
  } else {
    watcherId = await Geolocation.watchPosition({ enableHighAccuracy: true }, (p, err) => {
      if (err) return log(`GPS error: ${err.message}`);
      if (p) void procesarPosicion({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy), ts: p.timestamp });
    });
  }
  temporizador = setInterval(() => void revisar(), REVISION_CADA_MS);
  seguimiento.activo = true;
  log('Seguimiento iniciado');
}

export async function detener(motivo: string): Promise<void> {
  if (watcherId) {
    if (Capacitor.isNativePlatform()) await BackgroundGeolocation.removeWatcher({ id: watcherId });
    else await Geolocation.clearWatch({ id: watcherId });
  }
  watcherId = null;
  if (temporizador) clearInterval(temporizador);
  temporizador = null;
  seguimiento.activo = false;
  seguimiento.jornada = null;
  await Preferences.remove({ key: 'jornada' });
  log(`Seguimiento detenido (${motivo})`);
}

// ---------- API pública para las pantallas ----------

/** Botón "Enviar Localización". Lanza ApiError con un mensaje para mostrar si falla. */
export async function enviarLocalizacion(): Promise<void> {
  seguimiento.enviando = true;
  try {
    const c = await configuracion();
    const pos = await posicionActual();
    const r = await enviarOEncolar({ tipo: 'manual', pos, ts: pos.ts });
    seguimiento.ultimoEnvioManual = pos.ts;
    await escribir('ultimoEnvioManual', { fecha: fechaISO(), ts: pos.ts });
    log(`Envío manual (±${pos.precision} m)${r ? '' : ' — en cola'}`);

    if (jornadaTerminada(c)) return; // después de las 18:00 se registra, pero no hay seguimiento
    seguimiento.jornada = { fecha: fechaISO(), agencia: r?.agencia ?? null, dentro: true, ultimoEnvio: Date.now() };
    await guardarJornada();
    await iniciarVigilancia();
    void procesarPosicion(pos);
  } finally {
    seguimiento.enviando = false;
  }
}

/** Al abrir la app con sesión: retoma el seguimiento de hoy si corresponde. */
export async function reanudar(): Promise<void> {
  const m = await leer<{ fecha: string; ts: number }>('ultimoEnvioManual');
  seguimiento.ultimoEnvioManual = m?.fecha === fechaISO() ? m.ts : null;
  seguimiento.pendientes = (await cola()).length;
  const j = await leer<EstadoJornada>('jornada');
  if (!j || j.fecha !== fechaISO()) return;
  const c = await configuracion();
  if (jornadaTerminada(c)) return detener('fin de jornada');
  seguimiento.jornada = j;
  await iniciarVigilancia();
}

/** Cerrar sesión: detiene el seguimiento y borra la sesión. */
export async function alCerrarSesion(): Promise<void> {
  await enviarCola();
  await detener('cierre de sesión');
  seguimiento.ultimoEnvioManual = null;
}

Network.addListener('networkStatusChange', (s) => {
  if (s.connected) void enviarCola();
});
