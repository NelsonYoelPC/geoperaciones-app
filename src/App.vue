<template>
  <ion-app>
    <menu-lateral />
    <ion-router-outlet id="contenido" />
  </ion-app>
</template>

<script setup lang="ts">
import { IonApp, IonRouterOutlet, useIonRouter } from '@ionic/vue';
import { onMounted, onUnmounted } from 'vue';

import MenuLateral from '@/components/MenuLateral.vue';
import { alCerrarSesion } from '@/services/seguimiento';
import { borrarSesion, sesion } from '@/services/sesion';

const router = useIonRouter();

/** El servidor rechazó el token (usuario desactivado o sesión cerrada desde el panel): volver al login. */
async function sesionVencida() {
  if (!sesion.value) return;
  await alCerrarSesion();
  await borrarSesion();
  router.replace('/login');
}

onMounted(() => window.addEventListener('geo-sesion-vencida', sesionVencida));
onUnmounted(() => window.removeEventListener('geo-sesion-vencida', sesionVencida));
</script>
