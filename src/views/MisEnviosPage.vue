<template>
  <ion-page>
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-menu-button /></ion-buttons>
        <ion-title>Mis envíos</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" @ion-refresh="alDeslizar($event)">
        <ion-refresher-content pulling-text="Desliza para actualizar" refreshing-spinner="crescent" />
      </ion-refresher>
      <div class="cabecera-mes">
        <ion-button fill="clear" aria-label="Mes anterior" @click="cambiarMes(-1)"><ion-icon slot="icon-only" :icon="chevronBack" /></ion-button>
        <h2>{{ MESES[mes - 1] }} {{ anio }}</h2>
        <ion-button fill="clear" aria-label="Mes siguiente" :disabled="esMesActual" @click="cambiarMes(1)"><ion-icon slot="icon-only" :icon="chevronForward" /></ion-button>
      </div>

      <div class="calendario" :class="{ cargando }">
        <div v-for="d in ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']" :key="d" class="dia-semana">{{ d }}</div>
        <div v-for="n in desfase" :key="'v' + n" />
        <button
          v-for="dia in dias"
          :key="dia.fecha"
          type="button"
          class="dia"
          :class="[dia.estado, { seleccionado: dia.fecha === seleccionado?.fecha }]"
          @click="seleccionado = dia"
        >
          {{ dia.numero }}
        </button>
      </div>

      <div class="leyenda">
        <span><i class="punto ok" />Envió</span>
        <span><i class="punto falta" />No envió</span>
        <span><i class="punto pendiente" />Hoy</span>
        <span><i class="punto feriado" />Feriado</span>
        <span><i class="punto no-laboral" />Domingo</span>
      </div>

      <ion-card v-if="seleccionado" class="detalle">
        <ion-card-content>
          <h3>{{ titulo(seleccionado) }}</h3>
          <p v-if="seleccionado.estado === 'ok'" class="txt-ok">✅ Enviaste tu localización<br />Primer envío: {{ seleccionado.hora }}</p>
          <p v-else-if="seleccionado.estado === 'falta'" class="txt-falta">❌ No enviaste tu localización este día</p>
          <p v-else-if="seleccionado.estado === 'pendiente'">Aún no has enviado tu localización hoy.</p>
          <p v-else-if="seleccionado.estado === 'feriado'">🟣 Feriado: {{ seleccionado.feriado }}</p>
          <p v-else-if="seleccionado.estado === 'no-laboral'">Día no laborable.</p>
          <p v-else>Sin información para este día.</p>
        </ion-card-content>
      </ion-card>

      <ion-text v-if="error" color="danger"><p>{{ error }}</p></ion-text>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonMenuButton, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonHeader, IonIcon, IonPage, IonRefresher,
  IonRefresherContent, IonText, IonTitle, IonToolbar, onIonViewWillEnter,
} from '@ionic/vue';
import { chevronBack, chevronForward } from 'ionicons/icons';
import { computed, ref } from 'vue';

import { api } from '@/services/api';
import { sesion } from '@/services/sesion';
import { useActualizar } from '@/composables/actualizar';
import { refrescarConfiguracion, seguimiento } from '@/services/seguimiento';
import type { DiaConEnvio, Feriado } from '@/services/types';
import { DIAS_SEMANA, fechaISO, MESES } from '@/utils/fechas';

type Estado = 'ok' | 'falta' | 'pendiente' | 'feriado' | 'no-laboral' | 'sin-dato';
interface Dia { fecha: string; numero: number; estado: Estado; hora?: string; feriado?: string }

const hoyDate = new Date();
const anio = ref(hoyDate.getFullYear());
const mes = ref(hoyDate.getMonth() + 1);
const envios = ref<DiaConEnvio[]>([]);
const feriados = ref<Feriado[]>([]);
const seleccionado = ref<Dia | null>(null);
const cargando = ref(false);
const error = ref('');

const esMesActual = computed(() => anio.value === hoyDate.getFullYear() && mes.value === hoyDate.getMonth() + 1);
/** Casillas vacías antes del día 1 (semana empieza en lunes). */
const desfase = computed(() => (new Date(anio.value, mes.value - 1, 1).getDay() + 6) % 7);

const dias = computed<Dia[]>(() => {
  const hoy = fechaISO();
  const alta = sesion.value?.usuario.fecha_alta ?? '0000-00-00';
  const laborables = seguimiento.config?.dias_laborables ?? [1, 2, 3, 4, 5, 6];
  const total = new Date(anio.value, mes.value, 0).getDate();
  const lista: Dia[] = [];
  for (let n = 1; n <= total; n++) {
    const d = new Date(anio.value, mes.value - 1, n);
    const fecha = fechaISO(d);
    const envio = envios.value.find((e) => e.fecha === fecha);
    const feriado = feriados.value.find((f) => f.fecha === fecha);
    let estado: Estado;
    // El feriado se muestra siempre (también si es un día futuro, p. ej. mañana).
    if (envio) estado = 'ok';
    else if (feriado) estado = 'feriado';
    else if (fecha > hoy || fecha < alta) estado = 'sin-dato';
    else if (!laborables.includes(d.getDay())) estado = 'no-laboral';
    else if (fecha === hoy) estado = 'pendiente';
    else estado = 'falta';
    lista.push({ fecha, numero: n, estado, hora: envio?.primer_envio, feriado: feriado?.nombre });
  }
  return lista;
});

function titulo(d: Dia) {
  const f = new Date(d.fecha + 'T12:00:00');
  return `${DIAS_SEMANA[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()].toLowerCase()}`;
}

async function cargar() {
  if (!sesion.value) return;
  cargando.value = true;
  error.value = '';
  try {
    const t = sesion.value.token;
    [envios.value, feriados.value] = await Promise.all([
      api.misEnvios(t, anio.value, mes.value),
      api.feriados(t, anio.value),
      refrescarConfiguracion(),
    ]);
    seleccionado.value = dias.value.find((d) => d.fecha === fechaISO()) ?? null;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    cargando.value = false;
  }
}

function cambiarMes(delta: number) {
  const d = new Date(anio.value, mes.value - 1 + delta, 1);
  anio.value = d.getFullYear();
  mes.value = d.getMonth() + 1;
  seleccionado.value = null;
  void cargar();
}

onIonViewWillEnter(cargar);
const { alDeslizar } = useActualizar(cargar);
</script>

<style scoped>
.cabecera-mes, .calendario, .leyenda, .detalle { max-width: 440px; margin-left: auto; margin-right: auto; }
.cabecera-mes { display: flex; align-items: center; justify-content: space-between; }
.cabecera-mes h2 { margin: 0; font-size: 20px; }
.calendario { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin-top: 8px; transition: opacity 0.2s; }
.calendario.cargando { opacity: 0.4; }
.dia-semana { text-align: center; font-size: 12px; font-weight: 600; color: var(--ion-color-medium); padding-bottom: 4px; }
.dia {
  aspect-ratio: 1; border-radius: 50%; border: 2px solid transparent; font-size: 15px; font-weight: 600;
  background: var(--ion-color-light); color: var(--ion-color-medium);
}
.dia.ok { background: #2dd36f; color: #fff; }
.dia.falta { background: #eb445a; color: #fff; }
.dia.pendiente { background: #fff; color: var(--ion-color-dark); border-color: var(--ion-color-medium); }
.dia.feriado { background: #8e44ad; color: #fff; }
.dia.no-laboral { background: #d7d8da; color: #666; }
.dia.seleccionado { outline: 3px solid var(--ion-color-primary); outline-offset: 2px; }
.leyenda { display: flex; flex-wrap: wrap; gap: 10px 16px; justify-content: center; margin: 16px 0; font-size: 13px; }
.punto { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }
.punto.ok { background: #2dd36f; }
.punto.falta { background: #eb445a; }
.punto.pendiente { background: #fff; border: 2px solid var(--ion-color-medium); }
.punto.feriado { background: #8e44ad; }
.punto.no-laboral { background: #d7d8da; }
.detalle h3 { margin-top: 0; font-weight: 700; color: var(--ion-color-dark); }
.detalle p { font-size: 16px; line-height: 1.5; }
.txt-ok { color: var(--ion-color-success-shade); }
.txt-falta { color: var(--ion-color-danger); }
</style>
