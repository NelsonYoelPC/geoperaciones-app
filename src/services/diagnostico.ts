import { reactive } from 'vue';

/** Bitácora en memoria para la pantalla de diagnóstico (no se muestra al supervisor). */
export const diagnostico = reactive({ lineas: [] as string[] });

export function log(msg: string): void {
  const hora = new Date().toLocaleTimeString('es-PE', { hour12: false });
  diagnostico.lineas.unshift(`${hora}  ${msg}`);
  if (diagnostico.lineas.length > 300) diagnostico.lineas.length = 300;
  console.log('[GeOperaciones]', msg);
}
