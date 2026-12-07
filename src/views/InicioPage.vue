<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-menu-button /></ion-buttons>
        <ion-title>Enviar Localización</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" @ion-refresh="alDeslizar($event)">
        <ion-refresher-content pulling-text="Desliza para actualizar" refreshing-spinner="crescent" />
      </ion-refresher>
      <div class="bienvenida">
        <p class="saludo">Hola, <b>{{ sesion?.usuario.nombre }}</b></p>
        <p class="fecha">{{ hoy }}</p>
      </div>

      <div class="centro">
        <ion-button class="boton-envio" shape="round" :disabled="seguimiento.enviando" @click="enviar">
          <div class="boton-contenido">
            <ion-spinner v-if="seguimiento.enviando" name="crescent" />
            <ion-icon v-else :icon="navigateCircleOutline" />
            <span>{{ seguimiento.enviando ? 'Enviando…' : 'Enviar Localización' }}</span>
          </div>
        </ion-button>

        <div v-if="seguimiento.ultimoEnvioManual" class="estado ok">
          <ion-icon :icon="checkmarkCircle" />
          <span>Enviado a las {{ horaCorta(seguimiento.ultimoEnvioManual) }}</span>
        </div>
        <div v-else class="estado pendiente">Aún no has enviado tu localización hoy.</div>

        <p v-if="seguimiento.pendientes" class="pendientes">
          Sin conexión: {{ seguimiento.pendientes }} envío(s) se mandarán al recuperar internet.
        </p>
      </div>

      <ion-button expand="block" fill="outline" router-link="/mis-envios" router-direction="root">
        <ion-icon slot="start" :icon="calendarOutline" />
        Mis envíos
      </ion-button>

      <p class="version" @click="tocarVersion">Versión {{ version }}</p>

      <ion-toast :is-open="!!mensaje" :message="mensaje" :color="colorMensaje" :duration="3500" position="top" @did-dismiss="mensaje = ''" />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonMenuButton, IonPage, IonRefresher, IonRefresherContent, IonSpinner,
  IonTitle, IonToast, IonToolbar,
  useIonRouter,
} from '@ionic/vue';
import { calendarOutline, checkmarkCircle, navigateCircleOutline } from 'ionicons/icons';
import { computed, ref } from 'vue';

import { DIAGNOSTICO_HABILITADO } from '@/services/api';
import { useActualizar } from '@/composables/actualizar';
import { enviarLocalizacion, refrescarConfiguracion, seguimiento } from '@/services/seguimiento';
import { sesion } from '@/services/sesion';
import { horaCorta } from '@/utils/fechas';

const router = useIonRouter();
const version = __APP_VERSION__;
const mensaje = ref('');
const colorMensaje = ref<'success' | 'danger'>('success');
const hoy = computed(() =>
  new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
);

// Deslizar hacia abajo o volver a la app: relee la configuración del panel (hora de fin, intervalo, días).
const { alDeslizar } = useActualizar(async () => {
  await refrescarConfiguracion();
});

async function enviar() {
  try {
    await enviarLocalizacion();
    colorMensaje.value = 'success';
    mensaje.value = '✅ Localización enviada';
  } catch (e) {
    colorMensaje.value = 'danger';
    mensaje.value = (e as Error).message;
  }
}

// Pantalla de diagnóstico oculta: 5 toques sobre la versión (solo en versiones de prueba).
let toques = 0;
let ultimoToque = 0;
function tocarVersion() {
  if (!DIAGNOSTICO_HABILITADO) return;
  const ahora = Date.now();
  toques = ahora - ultimoToque < 800 ? toques + 1 : 1;
  ultimoToque = ahora;
  if (toques >= 5) {
    toques = 0;
    router.push('/diagnostico');
  }
}
</script>

<style scoped>
.bienvenida { background: #f4f8fc; border-radius: 14px; padding: 14px 16px; border-left: 4px solid var(--geo-yellow); }
.saludo { font-size: 18px; margin: 0; color: var(--geo-navy); }
.fecha { margin: 2px 0 0; color: var(--ion-color-medium); }
.fecha::first-letter { text-transform: uppercase; }
.centro { display: flex; flex-direction: column; align-items: center; margin: 40px 0; gap: 18px; }
.boton-envio { width: 230px; height: 230px; --border-radius: 50%; --box-shadow: 0 10px 30px rgba(0, 52, 98, 0.35), 0 0 0 10px #e6f8ff; }
.boton-contenido { display: flex; flex-direction: column; align-items: center; gap: 10px; white-space: normal; }
.boton-contenido ion-icon, .boton-contenido ion-spinner { font-size: 64px; width: 64px; height: 64px; }
.boton-contenido span { font-size: 19px; font-weight: 600; text-transform: none; line-height: 1.2; }
.estado { display: flex; align-items: center; gap: 8px; font-size: 17px; }
.estado.ok { color: var(--ion-color-success); font-weight: 600; }
.estado.ok ion-icon { font-size: 24px; }
.estado.pendiente { color: var(--ion-color-medium); }
.pendientes { color: var(--ion-color-warning-shade); font-size: 14px; text-align: center; margin: 0; }
.version { text-align: center; color: var(--ion-color-medium); font-size: 12px; margin-top: 32px; user-select: none; }
</style>
