import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth.js'
import AppShell from '@/components/layout/AppShell.vue'
import { sesionExpirada } from '@/composables/useInactividad.js'

const LoginView       = () => import('@/views/LoginView.vue')
const HomeView        = () => import('@/views/HomeView.vue')
const DashboardView   = () => import('@/views/DashboardView.vue')
const EmpleadosView   = () => import('@/views/empleados/EmpleadosView.vue')
const EmpleadoDetalle = () => import('@/views/empleados/EmpleadoDetalle.vue')

export const VISTAS_MAP = {
  home:          { path: '/',                label: 'Home',          icon: 'ti-home',              section: null },
  dashboard:     { path: '/dashboard',       label: 'Dashboard',     icon: 'ti-layout-dashboard',  section: null },
  empleados:     { path: '/empleados',       label: 'Empleados',     icon: 'ti-users',             section: 'Empleados' },
  colaboradores: { path: '/colaboradores',   label: 'Colaborador',   icon: 'ti-star',              section: 'Empleados' },
  biometrico:    { path: '/biometrico',      label: 'Tomar asistencia',    icon: 'ti-fingerprint',       section: 'Asistencias' },
  registros:     { path: '/registros',       label: 'Registros',     icon: 'ti-clipboard-list',    section: 'Asistencias' },
  prenomina:     { path: '/prenomina',       label: 'Pre-nómina',    icon: 'ti-chart-bar',         section: 'Reportes' },
  cargar_nomina: { path: '/cargar-nomina', label: 'Cargar nómina', icon: 'ti-cloud-upload', section: 'Reportes' },
  fatiga_buscador: { path: '/fatiga-buscador', label: 'Fatiga · Buscador', icon: 'ti-search', section: 'Reportes' },


  nomina_workflow: { path: '/nominas', label: 'Nóminas', icon: 'ti-list-check', section: 'Reportes' },

  altas_bajas:   { path: '/altas-bajas',     label: 'Altas y Bajas', icon: 'ti-arrows-up-down',    section: 'Reportes' },
  
  incidencias:   { path: '/incidencias',     label: 'Incidencias',   icon: 'ti-alert-triangle',    section: 'Reportes' },
  mapa_asistencias: { path: '/mapa-asistencias', label: 'Mapa de asistencias', icon: 'ti-map-pin', section: 'Asistencias' },
  registro_rapido:  { path: '/registro-rapido',   label: 'Registro rápido',   icon: 'ti-wand', section: 'Sistema' },
  camaras:       { path: '/camaras',         label: 'Cámaras',       icon: 'ti-camera',            section: 'Cámaras' },
  mesa_ayuda:    { path: '/mesa-ayuda',      label: 'Mesa de ayuda', icon: 'ti-headset',           section: 'Mesa de ayuda' },
  paquetes:      { path: '/paquetes',        label: 'Paquetes',      icon: 'ti-package',           section: 'Sistema' },
  dispositivos:  { path: '/dispositivos',    label: 'Dispositivos',  icon: 'ti-device-mobile',     section: 'Sistema' },
  sistema:       { path: '/sistema',         label: 'Sistema',       icon: 'ti-server-cog',        section: 'Sistema' },
  lector_biometrico: { path: '/lector-biometrico', label: 'Lector biométrico', icon: 'ti-fingerprint', section: 'Sistema' },
  biometricos_asistencia:   { path: '/biometricos-asistencia',   label: 'Asistencia unificada', icon: 'ti-fingerprint',           section: 'Sistema' },
  biometricos_equipos:      { path: '/biometricos-equipos',      label: 'Equipos biométricos',  icon: 'ti-device-desktop-analytics', section: 'Sistema' },
  biometricos_marcaciones:  { path: '/biometricos-marcaciones',  label: 'Marcaciones biométrico', icon: 'ti-list-details',          section: 'Sistema' },
  webhooks:      { path: '/webhooks',         label: 'Altas Grupo SS', icon: 'ti-webhook',          section: 'Empleados' },
  hospitales:    { path: '/hospitales',     label: 'Hospitales',    icon: 'ti-building-hospital', section: 'Administración' },
  catalogos:     { path: '/catalogos',       label: 'Catálogos',     icon: 'ti-list',              section: 'Administración' },
  tabulador:     { path: '/tabulador',       label: 'Tabulador',     icon: 'ti-ruler-2',           section: 'Administración' },
  usuarios:      { path: '/usuarios',        label: 'Usuarios',      icon: 'ti-shield-lock',       section: 'Sistema' },
  configuracion: { path: '/configuracion',   label: 'Configuración', icon: 'ti-settings',          section: 'Sistema' },
  importaciones: { path: '/importaciones',   label: 'Importaciones', icon: 'ti-cloud-upload',      section: 'Sistema' },
}

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { public: true }
  },
  {
    // Link de enrolamiento facial para el empleado (sin login)
    path: '/enrolar/:token',
    name: 'enrolar-publico',
    component: () => import('@/views/EnrolarPublicoView.vue'),
    meta: { openPublic: true },
  },
  {
    // Tomar asistencia desde el navegador (sin login)
    path: '/asistencia',
    name: 'asistencia-publica',
    component: () => import('@/views/AsistenciaPublicaView.vue'),
    meta: { openPublic: true },
  },
  {
    path: '/buscar-empleado',
    name: 'buscador-rapido',
    component: () => import('@/views/Buscadorrapidoview.vue'),
    meta: { public: true }, 
  },
  {
    // AppShell envuelve todas las rutas protegidas
    path: '/',
    component: AppShell,
    meta: { requiresAuth: true },
    children: [
      { path: '',                      name: 'home',              component: HomeView,                                                                   meta: { vista: 'home' } },
      { path: 'dashboard',             name: 'dashboard',         component: DashboardView,                                                              meta: { vista: 'dashboard' } },
      { path: 'empleados',             name: 'empleados',         component: EmpleadosView,                                                              meta: { vista: 'empleados' } },
      { path: 'empleados/nuevo',       name: 'empleado-nuevo',    component: () => import('@/views/empleados/EmpleadoNuevo.vue'),                         meta: { noAutoRefresh: true, vista: 'empleados' } },
      { path: 'empleados/:id',         name: 'empleado-detalle',  component: EmpleadoDetalle,                                                            meta: { vista: 'empleados' } },
      { path: 'colaboradores',         name: 'colaboradores',     component: () => import('@/views/ColaboradoresView.vue'),                               meta: { vista: 'colaboradores' } },
      { path: 'biometrico',            name: 'biometrico',        component: () => import('@/views/BiometricoView.vue'),                                  meta: { noAutoRefresh: true, vista: 'biometrico' } },
      { path: 'registros',             name: 'registros',         component: () => import('@/views/RegistrosView.vue'),                                   meta: { vista: 'registros' } },
      { path: 'prenomina',             name: 'prenomina',         component: () => import('@/views/PrenominaView.vue'),                                   meta: { vista: 'prenomina' } },
      { path: 'cargar-nomina', name: 'cargar-nomina', component: () => import('@/views/Procesarxlsmview.vue'), meta: { noAutoRefresh: true, vista: 'cargar_nomina' } },
      { path: 'fatiga-buscador', name: 'fatiga-buscador', component: () => import('@/views/FatigaBuscadorView.vue'), meta: { vista: 'fatiga_buscador' } },

      { path: 'altas-bajas',           name: 'altas-bajas',       component: () => import('@/views/AltasBajasView.vue'),                                  meta: { vista: 'altas_bajas' } },
      { path: 'incidencias',           name: 'incidencias',       component: () => import('@/views/IncidenciasView.vue'),                                  meta: { vista: 'incidencias' } },
      { path: 'mapa-asistencias',      name: 'mapa-asistencias',  component: () => import('@/views/MapaAsistenciasView.vue'),                             meta: { vista: 'mapa_asistencias' } },
      { path: 'registro-rapido',       name: 'registro-rapido',   component: () => import('@/views/RegistroRapidoView.vue'),                              meta: { noAutoRefresh: true, vista: 'registro_rapido' } },
      { path: 'camaras',               name: 'camaras',           component: () => import('@/views/camaras/CamarasView.vue'),                              meta: { vista: 'camaras' } },
      { path: 'paquetes',              name: 'paquetes',          component: () => import('@/views/PaquetesView.vue'),                                    meta: { vista: 'paquetes' } },
      { path: 'lector-biometrico',     name: 'lector-biometrico', component: () => import('@/views/LectorBiometricoView.vue'),                            meta: { noAutoRefresh: true, vista: 'lector_biometrico' } },
      { path: 'sistema',               name: 'sistema',           component: () => import('@/views/SistemaView.vue'),                                     meta: { noAutoRefresh: true, vista: 'sistema' } },
      { path: 'biometricos-asistencia',  name: 'biometricos-asistencia',  component: () => import('@/views/BiometricosAsistenciaView.vue'),  meta: { noAutoRefresh: true, vista: 'biometricos_asistencia' } },
      { path: 'biometricos-equipos',     name: 'biometricos-equipos',    component: () => import('@/views/BiometricosEquiposView.vue'),     meta: { noAutoRefresh: true, vista: 'biometricos_equipos' } },
      { path: 'biometricos-marcaciones', name: 'biometricos-marcaciones', component: () => import('@/views/BiometricosMarcacionesView.vue'), meta: { noAutoRefresh: true, vista: 'biometricos_marcaciones' } },
      { path: 'webhooks',                name: 'webhooks',                component: () => import('@/views/WebhooksView.vue'),               meta: { noAutoRefresh: true, vista: 'webhooks' } },
      { path: 'dispositivos',          name: 'dispositivos',     component: () => import('@/views/DispositivosView.vue'),                                meta: { vista: 'dispositivos' } },
      { path: 'mesa-ayuda',            name: 'mesa-ayuda',        component: () => import('@/views/mesa-ayuda/MesaAyudaView.vue'),                         meta: { vista: 'mesa_ayuda' } },
      { path: 'hospitales',            name: 'hospitales',        component: () => import('@/views/PlaceholderView.vue'),                                  meta: { vista: 'hospitales' } },
      { path: 'catalogos',             name: 'catalogos',         component: () => import('@/views/CatalogosView.vue'),                                   meta: { vista: 'catalogos' } },
      { path: 'parametros',            name: 'parametros',        component: () => import('@/views/ParametrosView.vue'),                                  meta: { vista: 'catalogos' } },
      { path: 'tabulador',             name: 'tabulador',         component: () => import('@/views/TabuladorView.vue'),                                   meta: { vista: 'tabulador' } },
      { path: 'usuarios',              name: 'usuarios',          component: () => import('@/views/UsuariosView.vue'),                                    meta: { vista: 'usuarios' } },
      { path: 'configuracion',         name: 'configuracion',     component: () => import('@/views/ConfiguracionView.vue'),                               meta: { vista: 'configuracion' } },
      { path: 'importaciones',         name: 'importaciones',     component: () => import('@/views/ImportacionesView.vue'),                               meta: { vista: 'importaciones' } },
      { path: 'importaciones/masiva',  name: 'importacion-masiva',component: () => import('@/views/ImportacionMasivaView.vue'),                           meta: { noAutoRefresh: true, vista: 'importaciones' } },
      { path: 'perfil', name: 'perfil', component: () => import('@/views/PerfilView.vue'), meta: { vista: 'home' } },
      { path: 'control-area', name: 'control-area', component: () => import('@/views/ControlAreaView.vue'), meta: { vista: 'home' } },
      { path: 'actividades', name: 'actividades', component: () => import('@/views/ActividadesView.vue'), meta: { vista: 'home' } },
      { path: 'nominas', name: 'nomina-workflow', component: () => import('@/views/NominaWorkflowView.vue'), meta: { vista: 'nomina_workflow' } },

    ]
  },
  // Cualquier ruta desconocida → home (o login si no autenticado, el guard lo maneja)
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

// ── GUARD GLOBAL ──────────────────────────────────────────────────────

router.beforeEach((to, from, next) => {
  const auth = useAuthStore()

  if (to.name === 'login') {
    sesionExpirada.value = false
  }

  // ← MOVER aquí, antes de evaluar vistas
  if (!auth.user && auth.accessToken) {
    auth.restoreSession()
  }

  if (to.meta.openPublic) return next()

  if (to.meta.public) {
    if (auth.isAuthenticated) return next('/')
    return next()
  }

  if (!auth.isAuthenticated) {
    return next({ name: 'login', query: { redirect: to.fullPath } })
  }

  if (to.meta.vista && to.meta.vista !== 'home') {
    console.log('vista pedida:', to.meta.vista, '| vistas del usuario:', auth.userVistas)

    // ← Ahora user ya está restaurado, userVistas calcula bien
    const tieneAcceso = auth.userVistas.includes(to.meta.vista)
    if (!tieneAcceso) return next('/')
  }

  next()
})

export default router