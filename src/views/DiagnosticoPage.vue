<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="dark">
        <ion-buttons slot="start"><ion-back-button default-href="/inicio" text="" /></ion-buttons>
        <ion-title>Diagnóstico (prueba)</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <h3>Estado</h3>
      <pre>{{ estado }}</pre>

      <template v-if="USAR_SIMULADO">
        <h3>Servidor simulado</h3>
        <ion-item>
          <ion-input v-model.number="intervalo" type="number" label="Intervalo de envío (min)" label-placement="stacked" />
          <ion-button slot="end" @click="guardarIntervalo">Guardar</ion-button>
        </ion-item>
        <p class="nota">Para probar rápido usa 1–2 min. Se aplica al próximo "Enviar Localización".</p>
        <ion-button size="small" color="danger" fill="outline" @click="borrar">Borrar registros simulados</ion-button>
        <h4>Registros internos (lo que vería el Jefe) — {{ registros.length }}</h4>
        <pre>{{ registros.slice(-30).reverse().map(formatear).join('\n') }}</pre>
      </template>

      <h3>Bitácora</h3>
      <pre>{{ diagnostico.lineas.join('\n') || '(vacía)' }}</pre>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonInput, IonItem, IonPage, IonTitle, IonToolbar, onIonViewWillEnter } from '@ionic/vue';
import { computed, ref } from 'vue';

import { USAR_SIMULADO } from '@/services/api';
import { diagnostico } from '@/services/diagnostico';
import { mockHerramientas } from '@/services/mock/mockApi';
import { seguimiento } from '@/services/seguimiento';

const intervalo = ref(mockHerramientas.intervalo());
const registros = ref(mockHerramientas.registros());

const estado = computed(() =>
  JSON.stringify(
    {
      seguimientoActivo: seguimiento.activo,
      pendientesEnCola: seguimiento.pendientes,
      jornada: seguimiento.jornada,
      ultimaPosicion: seguimiento.ultimaPosicion,
      config: seguimiento.config,
    },
    null,
    1,
  ),
);

function formatear(r: ReturnType<typeof mockHerramientas.registros>[number]) {
  const h = new Date(r.ts).toLocaleTimeString('es-PE', { hour12: false });
  if (r.tipo === 'fuera_de_rango') return `${h} u${r.usuarioId} FUERA DE RANGO`;
  return `${h} u${r.usuarioId} ${r.tipo} ag${r.agenciaId} ${r.distancia} m ${r.en_rango ? 'EN RANGO' : 'FUERA'} ±${r.precision}`;
}

function guardarIntervalo() {
  mockHerramientas.fijarIntervalo(Math.max(1, Number(intervalo.value) || 60));
}

function borrar() {
  mockHerramientas.borrarRegistros();
  registros.value = [];
}

onIonViewWillEnter(() => (registros.value = mockHerramientas.registros()));
</script>

<style scoped>
pre { font-size: 11px; background: var(--ion-color-light); padding: 8px; border-radius: 6px; white-space: pre-wrap; word-break: break-all; }
.nota { font-size: 12px; color: var(--ion-color-medium); }
</style>
