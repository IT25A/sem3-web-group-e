import { createRouter, createWebHistory } from 'vue-router'
import { isAuthenticated } from '../stores/auth'

/**
 * Routen gemäß docs/requirements-matrix.md (15 Unterseiten + 404-Fallback).
 * `meta.requiresAuth` markiert geschützte Seiten (Guard unten).
 */
export const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('../views/HomeView.vue'),
    meta: { title: 'Start' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: 'Login' },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../views/RegisterView.vue'),
    meta: { title: 'Registrierung' },
  },
  {
    path: '/students',
    name: 'students',
    component: () => import('../views/StudentListView.vue'),
    meta: { title: 'Schüler' },
  },
  {
    path: '/students/new',
    name: 'student-new',
    component: () => import('../views/StudentFormView.vue'),
    meta: { title: 'Schüler anlegen', requiresAuth: true },
  },
  {
    path: '/students/:id',
    name: 'student-detail',
    component: () => import('../views/StudentDetailView.vue'),
    meta: { title: 'Schülerdetail' },
  },
  {
    path: '/students/:id/edit',
    name: 'student-edit',
    component: () => import('../views/StudentFormView.vue'),
    meta: { title: 'Schüler bearbeiten', requiresAuth: true },
  },
  {
    path: '/classes',
    name: 'classes',
    component: () => import('../views/ClassesView.vue'),
    meta: { title: 'Klassen' },
  },
  {
    path: '/classbook',
    name: 'classbook',
    component: () => import('../views/ClassbookView.vue'),
    meta: { title: 'Klassenbuch', requiresAuth: true },
  },
  {
    path: '/calendar',
    name: 'calendar',
    component: () => import('../views/CalendarView.vue'),
    meta: { title: 'Kalender', requiresAuth: true },
  },
  {
    path: '/saved',
    name: 'saved',
    component: () => import('../views/SavedNotesView.vue'),
    meta: { title: 'Gespeicherte Notizen' },
  },
  {
    path: '/profile',
    name: 'profile',
    component: () => import('../views/ProfileView.vue'),
    meta: { title: 'Profil', requiresAuth: true },
  },
  {
    path: '/stats',
    name: 'stats',
    component: () => import('../views/StatsView.vue'),
    meta: { title: 'Statistik' },
  },
  {
    path: '/about',
    name: 'about',
    component: () => import('../views/AboutView.vue'),
    meta: { title: 'Info' },
  },
  {
    path: '/imprint',
    name: 'imprint',
    component: () => import('../views/ImprintView.vue'),
    meta: { title: 'Impressum' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../views/NotFoundView.vue'),
    meta: { title: '404' },
  },
]

/**
 * Globaler Navigations-Guard: setzt den Seitentitel und schützt Auth-Routen.
 * @param {import('vue-router').RouteLocationNormalized} to Zielroute
 * @returns {import('vue-router').RouteLocationRaw | undefined} Redirect-Ziel oder undefined
 */
export function authGuard(to) {
  document.title = to.meta?.title ? `${to.meta.title} – SchulKompass` : 'SchulKompass'
  if (to.meta?.requiresAuth && !isAuthenticated.value) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  return undefined
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
})

router.beforeEach(authGuard)

/** Konfigurierte Vue-Router-Instanz der Single Page Application. */
export default router
