import { Preferences } from '@capacitor/preferences';
import { ref } from 'vue';

import type { Sesion } from './types';

const CLAVE = 'sesion';

/** Sesión actual (null = no ha iniciado sesión). Se guarda en el celular. */
export const sesion = ref<Sesion | null>(null);

export async function cargarSesion(): Promise<Sesion | null> {
  const { value } = await Preferences.get({ key: CLAVE });
  sesion.value = value ? (JSON.parse(value) as Sesion) : null;
  return sesion.value;
}

export async function guardarSesion(s: Sesion): Promise<void> {
  sesion.value = s;
  await Preferences.set({ key: CLAVE, value: JSON.stringify(s) });
}

export async function borrarSesion(): Promise<void> {
  sesion.value = null;
  await Preferences.remove({ key: CLAVE });
}
