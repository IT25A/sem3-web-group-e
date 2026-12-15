import { createRouter, createWebHistory } from 'vue-router'

/**
 * Platzhalter-Routen gemäß docs/requirements-matrix.md (12 Unterseiten).
 * Pfade/Titel werden angepasst, sobald das Thema feststeht.
 * `meta.requiresAuth` markiert geschützte Seiten (Guard unten).
 */
const placeholder = () => import('../views/PlaceholderView.vue')

export const routes = [
  { path: '/', name: 'home', component: placeholder, meta: { title: 'Start' } },
  { path: '/login', name: 'login', component: placeholder, meta: { title: 'Login' } },
  { path: '/register', name: 'register', component: placeholder, meta: { title: 'Registrierung' } },
  { path: '/items', name: 'items', component: placeholder, meta: { title: 'Übersicht' } },
  {
    path: '/items/new',
    name: 'item-new',
    component: placeholder,
    meta: { title: 'Neu anlegen', requiresAuth: true },
  },
  { path: '/items/:id', name: 'item-detail', component: placeholder, meta: { title: 'Detail' } },
  {
    path: '/items/:id/edit',
    name: 'item-edit',
    component: placeholder,
    meta: { title: 'Bearbeiten', requiresAuth: true },
  },
  { path: '/saved', name: 'saved', component: placeholder, meta: { title: 'Gespeichert' } },
  {
    path: '/profile',
    name: 'profile',
    component: placeholder,
    meta: { title: 'Profil', requiresAuth: true },
  },
  { path: '/stats', name: 'stats', component: placeholder, meta: { title: 'Statistik' } },
  { path: '/about', name: 'about', component: placeholder, meta: { title: 'Info' } },
  { path: '/imprint', name: 'imprint', component: placeholder, meta: { title: 'Impressum' } },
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

// TODO(learn): Navigation Guard – geschützte Routen nur mit Login (Vue-Router-Konzept).
router.beforeEach((to) => {
  document.title = `${to.meta.title ?? ''} – Projekt`
})

export default router
