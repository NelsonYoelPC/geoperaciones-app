<template>
  <ion-menu content-id="contenido" type="overlay" :disabled="!usuario">
    <ion-content>
      <div class="cabecera">
        <div class="marca">
          <logo-andes class="marca-icono" />
          <div class="marca-texto">
            <strong>GeOperaciones</strong>
            <small>Caja Los Andes</small>
          </div>
        </div>
        <div v-if="usuario" class="usuario">
          <div class="avatar">{{ inicial }}</div>
          <div class="usuario-texto">
            <b>{{ usuario.nombre }}</b>
            <span>{{ NOMBRES_PERFIL[usuario.perfil] ?? usuario.perfil }}</span>
          </div>
        </div>
      </div>

      <ion-list lines="none" class="opciones">
        <ion-menu-toggle v-for="o in opciones" :key="o.ruta" :auto-hide="false">
          <ion-item
            button
            :detail="false"
            :router-link="o.ruta"
            router-direction="root"
            :class="{ activa: ruta.path === o.ruta }"
          >
            <ion-icon slot="start" :icon="o.icono" />
            <ion-label>{{ o.titulo }}</ion-label>
          </ion-item>
        </ion-menu-toggle>
      </ion-list>
    </ion-content>

    <ion-footer class="pie">
      <ion-item button lines="none" :detail="false" class="salir" @click="confirmar = true">
        <ion-icon slot="start" :icon="logOutOutline" />
        <ion-label>Cerrar sesión</ion-label>
      </ion-item>
      <p class="version">Versión {{ version }}</p>
    </ion-footer>

    <ion-alert
      :is-open="confirmar"
      header="Cerrar sesión"
      message="¿Seguro que deseas cerrar sesión?"
      :buttons="[{ text: 'Cancelar', role: 'cancel' }, { text: 'Cerrar sesión', role: 'confirm', handler: salir }]"
      @did-dismiss="confirmar = false"
    />
  </ion-menu>
</template>

<script setup lang="ts">
import {
  IonAlert, IonContent, IonFooter, IonIcon, IonItem, IonLabel, IonList, IonMenu, IonMenuToggle, menuController,
  useIonRouter,
} from '@ionic/vue';
import { calendarOutline, locateOutline, logOutOutline, navigateCircleOutline } from 'ionicons/icons';
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';

import LogoAndes from '@/components/LogoAndes.vue';
import { cerrarSesion } from '@/services/salida';
import { sesion } from '@/services/sesion';

const NOMBRES_PERFIL: Record<string, string> = {
  supervisor_regional: 'Supervisor Regional',
  supervisor_centralizado: 'Supervisor Centralizado',
  jefe_supervisores: 'Jefe de Supervisores',
  administrador: 'Administrador',
};

const router = useIonRouter();
const ruta = useRoute();
const version = __APP_VERSION__;
const confirmar = ref(false);

const usuario = computed(() => sesion.value?.usuario ?? null);
const inicial = computed(() => (usuario.value?.nombre ?? '?').trim().charAt(0).toUpperCase());

/** Cada perfil ve solo las opciones que su permiso permite. */
const opciones = computed(() => {
  const u = usuario.value;
  if (!u) return [];
  const lista = [];
  if (u.puede_enviar_localizacion) {
    lista.push({ ruta: '/inicio', titulo: 'Enviar Localización', icono: navigateCircleOutline });
    lista.push({ ruta: '/mis-envios', titulo: 'Mis envíos', icono: calendarOutline });
  }
  if (u.puede_fijar_ubicacion) lista.push({ ruta: '/fijar-ubicacion', titulo: 'Fijar ubicación de agencia', icono: locateOutline });
  return lista;
});

async function salir() {
  await menuController.close();
  await cerrarSesion();
  router.replace('/login');
}
</script>

<style scoped>
ion-menu { --width: 290px; }
.cabecera { padding: 22px 18px 16px; border-bottom: 1px solid #eef2f6; }
.marca { display: flex; align-items: center; gap: 10px; }
.marca-icono { width: 42px; height: 42px; flex-shrink: 0; }
.marca-texto { display: flex; flex-direction: column; line-height: 1.1; }
.marca-texto strong { color: var(--geo-navy); font-size: 18px; font-weight: 800; }
.marca-texto small { color: #64748b; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; }
.usuario {
  display: flex; align-items: center; gap: 10px; margin-top: 18px; padding: 10px 12px;
  background: #f4f8fc; border-radius: 12px;
}
.avatar {
  width: 38px; height: 38px; border-radius: 50%; background: var(--geo-navy); color: var(--geo-cyan);
  display: grid; place-items: center; font-weight: 800; flex-shrink: 0;
}
.usuario-texto { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
.usuario-texto b { color: #0f172a; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.usuario-texto span { color: #64748b; font-size: 12px; }
.opciones { padding: 12px 10px; }
.opciones ion-item {
  --border-radius: 10px; --padding-start: 12px; --min-height: 48px; margin-bottom: 4px;
  --color: #334155; font-weight: 500;
}
.opciones ion-item ion-icon { color: #7b8a9c; margin-inline-end: 14px; }
.opciones ion-item.activa {
  --background: #e6f8ff; --color: var(--geo-navy); font-weight: 700;
  box-shadow: inset 3px 0 0 var(--geo-yellow); border-radius: 10px;
}
.opciones ion-item.activa ion-icon { color: var(--geo-navy); }
.pie { border-top: 1px solid #eef2f6; padding: 8px 10px 12px; box-shadow: none; }
.salir { --color: #e11d48; --border-radius: 10px; font-weight: 600; }
.salir ion-icon { color: #e11d48; margin-inline-end: 14px; }
.version { text-align: center; color: #94a3b8; font-size: 11px; margin: 6px 0 0; }
</style>
