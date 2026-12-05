/**
 * Contrato entre la app y el servidor. El servidor simulado y la futura API de
 * Laravel implementan exactamente esta interfaz.
 */

export type Perfil = 'supervisor_regional' | 'supervisor_centralizado' | 'jefe_supervisores' | 'administrador';

export interface Usuario {
  id: number;
  nombre: string;
  usuario: string;
  perfil: Perfil;
  /** Permiso configurable por perfil: puede usar "Enviar Localización". */
  puede_enviar_localizacion: boolean;
  /** Permiso del Administrador: fijar la ubicación de una agencia desde el celular. */
  puede_fijar_ubicacion: boolean;
  /** Fecha de alta (YYYY-MM-DD): antes de esta fecha el calendario no pinta días. */
  fecha_alta: string;
}

export interface Sesion {
  token: string;
  usuario: Usuario;
}

export interface Configuracion {
  /** Hora de fin de jornada, "HH:MM". Al llegar se detiene el seguimiento. */
  hora_fin: string;
  /** Minutos entre envíos automáticos mientras está en la agencia. */
  intervalo_minutos: number;
  /** Días laborables: 0=domingo … 6=sábado. */
  dias_laborables: number[];
}

/** Geocerca de la agencia. La app la usa solo para saber si salió; nunca se muestra. */
export interface AgenciaGeocerca {
  id: number;
  lat: number;
  lng: number;
  radio: number;
}

export interface Agencia extends AgenciaGeocerca {
  codigo: string;
  nombre: string;
  departamento: string;
  direccion: string;
}

export interface Posicion {
  lat: number;
  lng: number;
  precision: number;
  /** Momento de la lectura (ms). */
  ts: number;
}

/** manual = botón; automatico = cada intervalo; regreso = volvió al radio. */
export type TipoEnvio = 'manual' | 'automatico' | 'regreso';

export interface RespuestaEnvio {
  ok: true;
  agencia: AgenciaGeocerca;
}

export interface Feriado {
  fecha: string;
  nombre: string;
}

/** Un día con al menos un envío; solo la hora del primer envío manual. */
export interface DiaConEnvio {
  fecha: string;
  primer_envio: string;
}

export interface Api {
  login(usuario: string, password: string): Promise<Sesion>;
  logout(token: string): Promise<void>;
  configuracion(token: string): Promise<Configuracion>;
  enviarLocalizacion(token: string, pos: Posicion, tipo: TipoEnvio): Promise<RespuestaEnvio>;
  /** Aviso de salida del radio: sin coordenadas. */
  reportarFueraDeRango(token: string, ts: number): Promise<void>;
  misEnvios(token: string, anio: number, mes: number): Promise<DiaConEnvio[]>;
  feriados(token: string, anio: number): Promise<Feriado[]>;
  agencias(token: string): Promise<Agencia[]>;
  fijarUbicacionAgencia(token: string, agenciaId: number, pos: Posicion): Promise<Agencia>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    /** true si fue un problema de red (se puede reintentar más tarde). */
    public readonly sinConexion = false,
  ) {
    super(message);
  }
}
