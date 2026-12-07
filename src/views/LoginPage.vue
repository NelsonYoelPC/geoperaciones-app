<template>
  <ion-page>
    <ion-content class="ion-padding" :fullscreen="true">
      <div class="contenedor">
        <div class="marca">
          <logo-andes class="logo" />
          <h1>GeOperaciones</h1>
          <span class="empresa">Caja Los Andes</span>
          <p>Ingresa con el usuario que te asignó el Administrador.</p>
        </div>

        <form @submit.prevent="ingresar">
          <ion-list lines="full" class="formulario">
            <ion-item>
              <ion-input v-model="usuario" label="Usuario" label-placement="stacked" autocomplete="username" autocapitalize="off" required />
            </ion-item>
            <ion-item>
              <ion-input v-model="password" label="Contraseña" label-placement="stacked" type="password" autocomplete="current-password" required>
                <ion-input-password-toggle slot="end" />
              </ion-input>
            </ion-item>
          </ion-list>

          <ion-text v-if="error" color="danger"><p class="error">{{ error }}</p></ion-text>

          <ion-button expand="block" type="submit" size="large" :disabled="cargando">
            <ion-spinner v-if="cargando" name="crescent" />
            <span v-else>Ingresar</span>
          </ion-button>
        </form>

        <p v-if="USAR_SIMULADO" class="ayuda">
          Modo de prueba (servidor simulado)<br />
          Supervisor: <b>regional</b> / <b>123456</b> · <b>central</b> / <b>123456</b><br />
          Administrador: <b>admin</b> / <b>admin123</b>
        </p>
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import {
  IonButton, IonContent, IonInput, IonInputPasswordToggle, IonItem, IonList, IonPage, IonSpinner, IonText,
  useIonRouter,
} from '@ionic/vue';
import { ref } from 'vue';

import LogoAndes from '@/components/LogoAndes.vue';
import { api, USAR_SIMULADO } from '@/services/api';
import { guardarSesion } from '@/services/sesion';
import { reanudar } from '@/services/seguimiento';

const router = useIonRouter();
const usuario = ref('');
const password = ref('');
const error = ref('');
const cargando = ref(false);

async function ingresar() {
  error.value = '';
  cargando.value = true;
  try {
    const s = await api.login(usuario.value, password.value);
    await guardarSesion(s);
    await reanudar();
    password.value = '';
    router.replace(s.usuario.puede_enviar_localizacion ? '/inicio' : '/fijar-ubicacion');
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    cargando.value = false;
  }
}
</script>

<style scoped>
.contenedor { max-width: 420px; margin: 0 auto; padding-top: 12vh; }
.marca { text-align: center; margin-bottom: 24px; }
.logo { display: block; width: 96px; height: 96px; margin: 0 auto; filter: drop-shadow(0 12px 24px rgba(0, 203, 255, 0.35)); }
.marca h1 { margin: 14px 0 0; font-weight: 800; color: var(--geo-navy); }
.empresa { display: inline-block; margin: 2px 0 10px; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #64748b; border-bottom: 3px solid var(--geo-yellow); padding-bottom: 2px; }
.marca p { color: var(--ion-color-medium); margin: 0; }
.formulario { border-radius: 14px; margin-bottom: 16px; border: 1px solid #e3e9f0; }
.error { text-align: center; }
.ayuda { margin-top: 32px; font-size: 13px; text-align: center; color: var(--ion-color-medium); line-height: 1.6; }
</style>
