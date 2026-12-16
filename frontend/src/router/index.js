import { createRouter, createWebHistory } from 'vue-router'
import { isAuthenticated } from '../stores/auth'

/**
 * Routen gemäß docs/requirements-matrix.md (12 Unterseiten).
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

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach((to) => {
  document.title = `${to.meta.title ?? ''} – SchulKompass`
  if (to.meta.requiresAuth && !isAuthenticated.value) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
})

export default router
