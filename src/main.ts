import { IonicVue } from '@ionic/vue';
import { createApp } from 'vue';

import App from './App.vue';
import router from './router';
import { reanudar } from './services/seguimiento';
import { cargarSesion } from './services/sesion';

/* Core CSS required for Ionic components to work properly */
import '@ionic/vue/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/float-elements.css';
import '@ionic/vue/css/text-alignment.css';
import '@ionic/vue/css/text-transformation.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';

/**
 * Ionic Dark Mode
 * -----------------------------------------------------
 * For more info, please see:
 * https://ionicframework.com/docs/theming/dark-mode
 */

/* @import '@ionic/vue/css/palettes/dark.always.css'; */
/* @import '@ionic/vue/css/palettes/dark.class.css'; */
/* Modo oscuro desactivado: la app usa siempre tema claro. */

/* Theme variables */
import './theme/variables.css';

// Recupera la sesión guardada (y retoma el seguimiento de hoy) antes de iniciar el router,
// para que la primera navegación ya sepa si el usuario tiene sesión.
cargarSesion()
  .then((s) => (s ? reanudar() : undefined))
  .catch((e) => console.error(e))
  .finally(() => {
    const app = createApp(App).use(IonicVue).use(router);
    router.isReady().then(() => app.mount('#app'));
  });
