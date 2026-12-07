import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import { onIonViewDidEnter, onIonViewDidLeave } from '@ionic/vue';

/**
 * Actualizar los datos de una pantalla:
 *  - al deslizar hacia abajo (ion-refresher), y
 *  - al volver a la app (por ejemplo, después de cambiar algo en el panel web).
 */
export function useActualizar(cargar: () => Promise<void>): { alDeslizar: (ev: CustomEvent) => Promise<void> } {
  let oyente: PluginListenerHandle | null = null;

  onIonViewDidEnter(async () => {
    oyente = await App.addListener('resume', () => void cargar());
  });
  onIonViewDidLeave(() => {
    void oyente?.remove();
    oyente = null;
  });

  async function alDeslizar(ev: CustomEvent) {
    try {
      await cargar();
    } finally {
      await (ev.target as HTMLIonRefresherElement).complete();
    }
  }

  return { alDeslizar };
}
