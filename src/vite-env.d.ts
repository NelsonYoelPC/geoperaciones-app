/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** "false" para usar la API real de Laravel en lugar del servidor simulado. */
  readonly VITE_USAR_SIMULADO?: string;
  /** URL base de Laravel, p. ej. https://geoperaciones.pe */
  readonly VITE_API_URL?: string;
  /** "true" para incluir la pantalla de diagnóstico en un APK de prueba. */
  readonly VITE_DIAGNOSTICO?: string;
}
