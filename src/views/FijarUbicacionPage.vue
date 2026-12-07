<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-menu-button /></ion-buttons>
        <ion-title>Fijar ubicación</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar v-model="filtro" placeholder="Buscar agencia o departamento" />
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" @ion-refresh="alDeslizar($event)">
        <ion-refresher-content pulling-text="Desliza para actualizar" refreshing-spinner="crescent" />
      </ion-refresher>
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
  IonAlert, IonButton, IonButtons, IonContent, IonHeader, IonItem, IonLabel, IonList, IonMenuButton, IonPage,
  IonRefresher, IonRefresherContent, IonSearchbar, IonSpinner, IonTitle, IonToast, IonToolbar, onIonViewWillEnter,
} from '@ionic/vue';
import { computed, ref } from 'vue';

import { useActualizar } from '@/composables/actualizar';
import { api } from '@/services/api';
import { posicionActual } from '@/services/seguimiento';
import { sesion } from '@/services/sesion';
import type { Agencia, Posicion } from '@/services/types';
import { distanciaMetros } from '@/utils/geo';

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

async function cargarAgencias() {
  if (!sesion.value) return;
  try {
    agencias.value = await api.agencias(sesion.value.token);
  } catch (e) {
    avisar((e as Error).message, false);
  }
}

onIonViewWillEnter(cargarAgencias);
const { alDeslizar } = useActualizar(cargarAgencias);
</script>

<style scoped>
.ayuda { color: var(--ion-color-medium); font-size: 14px; }
.coords { font-family: monospace; font-size: 12px; }
</style>
