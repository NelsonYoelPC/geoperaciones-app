import { httpApi } from './httpApi';
import { mockApi } from './mock/mockApi';
import type { Api } from './types';

/** Mientras no exista Laravel se usa el servidor simulado (por defecto). */
export const USAR_SIMULADO = import.meta.env.VITE_USAR_SIMULADO !== 'false';

/** Pantalla de diagnóstico oculta: visible en desarrollo y en APK de prueba. */
export const DIAGNOSTICO_HABILITADO = import.meta.env.DEV || import.meta.env.VITE_DIAGNOSTICO === 'true';

export const api: Api = USAR_SIMULADO ? mockApi : httpApi;
