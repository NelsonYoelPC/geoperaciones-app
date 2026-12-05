<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons v-if="sesion?.usuario.puede_enviar_localizacion" slot="start"><ion-back-button default-href="/inicio" text="" /></ion-buttons>
        <ion-title>Fijar ubicación de agencia</ion-title>
        <ion-buttons slot="end">
          <ion-button aria-label="Cerrar sesión" @click="salir"><ion-icon slot="icon-only" :icon="logOutOutline" /></ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar v-model="filtro" placeholder="Buscar agencia o departamento" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <p class="ion-padding-horizontal ayuda">
        Estando <b>dentro de la agencia</b>, elígela en la lista y presiona <b>Fijar aquí</b>. Su ubicación se reemplaza por la de tu celular.
      </p>
      <ion-list>
        <ion-item v-for="a in filtradas" :key="a.id">
          <ion-label>
            <h2>{{ a.nombre }}</h2>
            <p>{{ a.codigo }} · {{ a.departamento }} · {{ a.direccion }}</p>
            <p class="coords">{{ a.lat.toFixed(6) }}, {{ a.lng.toFixed(6) }} · radio {{ a.radio }} m</p>
          </ion-label>
          <ion-button slot="end" size="small" :disabled="!!fijando" @click="pedirConfirmacion(a)">
            <ion-spinner v-if="fijando === a.id" name="crescent" />
            <span v-else>Fijar aquí</span>
          </ion-button>
        </ion-item>
      </ion-list>

      <ion-alert
        :is-open="!!confirmar"
        header="Fijar ubicación"
        :message="confirmar ? mensajeConfirmacion : ''"
        :buttons="[{ text: 'Cancelar', role: 'cancel' }, { text: 'Fijar', role: 'confirm', handler: fijar }]"
        @did-dismiss="confirmar = null"
      />
      <ion-toast :is-open="!!mensaje" :message="mensaje" :color="colorMensaje" :duration="4000" position="top" @did-dismiss="mensaje = ''" />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonAlert, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonPage,
  IonSearchbar, IonSpinner, IonTitle, IonToast, IonToolbar, onIonViewWillEnter, useIonRouter,
} from '@ionic/vue';
import { logOutOutline } from 'ionicons/icons';
import { computed, ref } from 'vue';

import { api } from '@/services/api';
import { borrarSesion, sesion } from '@/services/sesion';
import { alCerrarSesion, posicionActual } from '@/services/seguimiento';
import type { Agencia, Posicion } from '@/services/types';
import { distanciaMetros } from '@/utils/geo';

const router = useIonRouter();
const agencias = ref<Agencia[]>([]);
const filtro = ref('');
const fijando = ref<number | null>(null);
const confirmar = ref<{ agencia: Agencia; pos: Posicion } | null>(null);
const mensaje = ref('');
const colorMensaje = ref<'success' | 'danger'>('success');

const filtradas = computed(() => {
  const f = filtro.value.trim().toLowerCase();
  return f ? agencias.value.filter((a) => `${a.nombre} ${a.departamento} ${a.codigo}`.toLowerCase().includes(f)) : agencias.value;
});

const mensajeConfirmacion = computed(() => {
  if (!confirmar.value) return '';
  const { agencia: a, pos } = confirmar.value;
  const d = Math.round(distanciaMetros(pos.lat, pos.lng, a.lat, a.lng));
  return `${a.nombre}: la nueva ubicación está a ${d} m de la actual (precisión del GPS ±${pos.precision} m). ¿Confirmas?`;
});

function avisar(texto: string, ok: boolean) {
  colorMensaje.value = ok ? 'success' : 'danger';
  mensaje.value = texto;
}

async function pedirConfirmacion(agencia: Agencia) {
  fijando.value = agencia.id;
  try {
    const pos = await posicionActual();
    if (pos.precision > 50) return avisar(`Precisión baja (±${pos.precision} m). Acércate a una ventana o sal a la puerta y reintenta.`, false);
    confirmar.value = { agencia, pos };
  } catch (e) {
    avisar((e as Error).message, false);
  } finally {
    fijando.value = null;
  }
}

async function fijar() {
  if (!confirmar.value || !sesion.value) return;
  const { agencia, pos } = confirmar.value;
  fijando.value = agencia.id;
  try {
    const nueva = await api.fijarUbicacionAgencia(sesion.value.token, agencia.id, pos);
    agencias.value = agencias.value.map((a) => (a.id === nueva.id ? nueva : a));
    avisar(`Ubicación de ${nueva.nombre} actualizada.`, true);
  } catch (e) {
    avisar((e as Error).message, false);
  } finally {
    fijando.value = null;
  }
}

async function salir() {
  const token = sesion.value?.token;
  await alCerrarSesion();
  if (token) await api.logout(token).catch(() => undefined);
  await borrarSesion();
  router.replace('/login');
}

onIonViewWillEnter(async () => {
  if (!sesion.value) return;
  try {
    agencias.value = await api.agencias(sesion.value.token);
  } catch (e) {
    avisar((e as Error).message, false);
  }
});
</script>

<style scoped>
.ayuda { color: var(--ion-color-medium); font-size: 14px; }
.coords { font-family: monospace; font-size: 12px; }
</style>
