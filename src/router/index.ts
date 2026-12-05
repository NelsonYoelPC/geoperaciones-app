import { createRouter, createWebHistory } from '@ionic/vue-router';
import type { RouteRecordRaw } from 'vue-router';

import { DIAGNOSTICO_HABILITADO } from '@/services/api';
import { sesion } from '@/services/sesion';
import InicioPage from '@/views/InicioPage.vue';
import LoginPage from '@/views/LoginPage.vue';

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/inicio' },
  { path: '/login', component: LoginPage, meta: { publica: true } },
  { path: '/inicio', component: InicioPage, meta: { requiere: 'enviar' } },
  { path: '/mis-envios', component: () => import('@/views/MisEnviosPage.vue'), meta: { requiere: 'enviar' } },
  { path: '/fijar-ubicacion', component: () => import('@/views/FijarUbicacionPage.vue'), meta: { requiere: 'fijar' } },
  ...(DIAGNOSTICO_HABILITADO ? [{ path: '/diagnostico', component: () => import('@/views/DiagnosticoPage.vue') }] : []),
  { path: '/:pathMatch(.*)*', redirect: '/inicio' },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

/** Sin sesión → login. Cada perfil solo entra a las pantallas que su permiso permite. */
router.beforeEach((to) => {
  const u = sesion.value?.usuario;
  if (to.meta.publica) return u ? (u.puede_enviar_localizacion ? '/inicio' : '/fijar-ubicacion') : true;
  if (!u) return '/login';
  if (to.meta.requiere === 'enviar' && !u.puede_enviar_localizacion) return u.puede_fijar_ubicacion ? '/fijar-ubicacion' : '/login';
  if (to.meta.requiere === 'fijar' && !u.puede_fijar_ubicacion) return '/inicio';
  return true;
});

export default router;
