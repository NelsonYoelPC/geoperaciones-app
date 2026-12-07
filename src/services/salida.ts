import { api } from './api';
import { alCerrarSesion } from './seguimiento';
import { borrarSesion, sesion } from './sesion';

/** Cierra la sesión: detiene el seguimiento, avisa al servidor y borra la sesión guardada. */
export async function cerrarSesion(): Promise<void> {
  const token = sesion.value?.token;
  await alCerrarSesion();
  if (token) await api.logout(token).catch(() => undefined);
  await borrarSesion();
}
