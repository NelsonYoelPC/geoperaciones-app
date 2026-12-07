import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'pe.geoperaciones.app',
  appName: 'GeOperaciones',
  webDir: 'dist',
  plugins: {
    // Las peticiones al servidor se hacen desde Android (no desde el navegador interno):
    // así funciona con el servidor de la PC por http en la red local, sin bloqueos.
    CapacitorHttp: { enabled: true },
  },
};

export default config;
