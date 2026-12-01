import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authService } from '@/services/auth.service.js'
import router from '@/router/index.js'
import { sesionExpirada } from '@/composables/useInactividad.js'
import axios from 'axios'
import { API_BASE } from '@/services/api.js'
import { VISTAS_OCULTAS } from '@/config/flags.js'

export const useAuthStore = defineStore('auth', () => {
  const user         = ref(null)
  const accessToken  = ref(localStorage.getItem('access_token')  || null)
  const refreshToken = ref(localStorage.getItem('refresh_token') || null)

  const isAuthenticated = computed(() => !!accessToken.value)

  // nivel y rol_nivel son el mismo campo — soportamos ambos por si el objeto
  // viene del localStorage (sesión restaurada) o recién del login
  const userRole = computed(() =>
    user.value?.nivel ?? user.value?.rol_nivel ?? null
  )

  const userVistas = computed(() => _userVistas().filter(v => !VISTAS_OCULTAS.includes(v)))

  function _userVistas() {
    const nivel = user.value?.nivel ?? user.value?.rol_nivel
    if (nivel === 1 || nivel === 2) return [
      'mapa_asistencias', 'quien_checo',
      'dashboard', 'empleados', 'colaboradores', 'biometrico',
      'registros', 'prenomina', 'cargar_nomina', 'altas_bajas',
      'nomina_workflow', 'revisar_nomina', 'dispersar_nomina',   
      'incidencias', 'hospitales', 'catalogos', 'tabulador',
      'usuarios', 'configuracion', 'importaciones', 'fatiga_buscador',
      'camaras', 'mesa_ayuda', 'paquetes', 'dispositivos', 'sistema', 'lector_biometrico',
      'biometricos_asistencia', 'biometricos_equipos', 'biometricos_pasar', 'biometricos_marcaciones', 'webhooks',
    ]
    // Biométrico es una vista base: la ven todos los usuarios siempre.
    // Registros NO: depende de los permisos asignados (módulo asistencias).
    const vistas = [...(user.value?.vistas || [])]
    const extra = ['biometrico']
    if (nivel === 3) extra.push('empleados', 'incidencias')   // base del operador
    extra.forEach(v => { if (!vistas.includes(v)) vistas.push(v) })
    return vistas
  }

  // ¿Puede hacer `accion` (leer|crear|actualizar|eliminar) en `modulo`?
  // SuperAdmin siempre. Sesiones viejas sin `permisos` se dejan pasar hasta
  // que vuelvan a iniciar sesión.
  // Base del Operador (nivel 3): siempre puede esto, además de su matriz.
  const BASE_NIVEL3 = {
    empleados:   ['leer', 'crear', 'actualizar'],
    incidencias: ['leer', 'crear'],
  }

  function can(modulo, accion) {
    const nivel = user.value?.nivel ?? user.value?.rol_nivel
    if (nivel === 1 || nivel === 2) return true
    if (nivel === 3 && BASE_NIVEL3[modulo]?.includes(accion)) return true
    const p = user.value?.permisos
    if (!p) return true
    return !!p[modulo]?.[accion]
  }

  // Administrador o superior (nivel 1-2)
  const esAdmin = computed(() => {
    const nivel = user.value?.nivel ?? user.value?.rol_nivel
    return nivel === 1 || nivel === 2
  })

  const userName = computed(() => user.value?.nombre || '')

  const userInitials = computed(() => {
    if (!user.value?.nombre) return 'US'
    return user.value.nombre
      .split(' ')
      .slice(0, 2)
      .map(n => n[0])
      .join('')
      .toUpperCase()
  })

  async function login(credentials) {
    const data = await authService.login(credentials)

    sesionExpirada.value = false
    accessToken.value    = data.access_token
    refreshToken.value   = data.refresh_token
    user.value           = data.user

    localStorage.setItem('access_token',  data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    localStorage.setItem('user',          JSON.stringify(data.user))

    return data
  }

  async function logout() {
    try { await authService.logout() } catch {}
    clearSession()
    router.push('/login')
  }

  async function refreshAccessToken() {
    try {
      // Usar axios directo — NO api.js para evitar el interceptor de 401
      const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
        refresh_token: refreshToken.value
      }, {
        headers: { 'Content-Type': 'application/json' }
      })

      const newToken   = data.data.tokens?.access_token  || data.data.access_token
      const newRefresh = data.data.tokens?.refresh_token || data.data.refresh_token

      accessToken.value = newToken
      localStorage.setItem('access_token', newToken)

      if (newRefresh) {
        refreshToken.value = newRefresh
        localStorage.setItem('refresh_token', newRefresh)
      }

      return newToken
    } catch {
      // Silencioso — no disparar sesionExpirada aquí
      return null
    }
  }

  function restoreSession() {
    try {
      const savedUser = localStorage.getItem('user')
      if (savedUser && savedUser !== 'undefined') {
        user.value = JSON.parse(savedUser)
      }
    } catch {
      localStorage.removeItem('user')
    }
  }

  function clearSession() {
    user.value         = null
    accessToken.value  = null
    refreshToken.value = null
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    localStorage.removeItem('user')
  }

  return {
    user, accessToken, refreshToken,
    isAuthenticated, userRole, userVistas, can, esAdmin,
    userName, userInitials,
    login, logout, refreshAccessToken,
    restoreSession, clearSession,
  }
})