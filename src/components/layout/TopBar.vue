<template>
  <header class="topbar">
    <button class="tb-btn" @click="ui.toggleSidebar()" aria-label="Toggle sidebar">
      <i class="ti ti-menu-2"></i>
    </button>

    <Breadcrumb />

    <button class="search-trigger" @click="ui.openCmdPalette()">
      <i class="ti ti-search" aria-hidden="true"></i>
      <span>Buscar empleado, reporte...</span>
      <kbd class="kb">Ctrl K</kbd>
    </button>

    <div class="topbar-right">
      <button class="tb-btn" :class="{ spinning: ui.refrescando }" @click="ui.refrescar()" :title="'Actualizar (auto cada 3 min) · última: ' + horaAct" aria-label="Actualizar">
        <i class="ti ti-refresh"></i>
      </button>

      <button class="tb-btn" @click="ui.toggleTheme()" :aria-label="ui.isDark ? 'Modo claro' : 'Modo oscuro'">
        <i :class="['ti', ui.isDark ? 'ti-sun' : 'ti-moon']"></i>
      </button>

      <button class="tb-btn" @click="ui.openMetodos()" aria-label="Métodos">
        <i class="ti ti-apps"></i>
      </button>

      <div class="notif-wrap" ref="notifRef">
        <button class="tb-btn notif-btn" aria-label="Notificaciones" @click="toggleNotif()">
          <i class="ti ti-bell"></i>
          <span v-if="totalAvisos" class="notif-num">{{ totalAvisos > 99 ? '99+' : totalAvisos }}</span>
        </button>

        <transition name="dropdown">
          <div v-if="notifOpen" class="notif-dropdown">
            <div class="nd-hdr"><b>Notificaciones</b><span class="nd-sub">Altas de Grupo SS · últimas 24 h</span></div>
            <div v-if="!itemsAvisos.length" class="nd-vacio"><i class="ti ti-circle-check"></i> Todo al corriente</div>
            <div v-for="it in itemsAvisos" :key="it.k" class="nd-item" @click="irAviso(it.to)">
              <span class="nd-ico" :class="it.tono"><i :class="['ti', it.ico]"></i></span>
              <span class="nd-txt"><b>{{ it.n }}</b> {{ it.txt }}</span>
              <i class="ti ti-chevron-right nd-go"></i>
            </div>
          </div>
        </transition>
      </div>

      <!-- Perfil dropdown -->
      <div class="profile-wrap" ref="profileRef">
        <div class="user-chip" @click="toggleProfile()">
          <AvatarInitials :initials="auth.userInitials" :size="24" :fontSize="10" />
          <span class="user-chip-name">{{ auth.userName || 'Usuario' }}</span>
          <i class="ti ti-chevron-down chip-arrow" :class="{ rotated: profileOpen }"></i>
        </div>

        <transition name="dropdown">
          <div v-if="profileOpen" class="profile-dropdown">
            <!-- Header -->
            <div class="pd-header">
              <AvatarInitials :initials="auth.userInitials" :size="40" :fontSize="15" />
              <div class="pd-info">
                <p class="pd-name">{{ auth.userName }}</p>
                <span class="pd-role">{{ auth.user?.rol }}</span>
                <span class="pd-correo">{{ auth.user?.correo }}</span>
              </div>
            </div>

            <div class="pd-divider"></div>

            <!-- Items -->
            <div class="pd-item" @click="irA('/perfil?tab=perfil')">
              <i class="ti ti-user"></i> Mi perfil
            </div>
            <div class="pd-item" @click="irA('/perfil?tab=config')">
              <i class="ti ti-settings"></i> Configuración
            </div>
            <div class="pd-item" @click="irA('/perfil?tab=password')">
              <i class="ti ti-shield-lock"></i> Cambiar contraseña
            </div>

            <div class="pd-divider"></div>

            <div class="pd-item danger" @click="handleLogout()">
              <i class="ti ti-logout" aria-hidden="true"></i>
              Cerrar sesión
            </div>
          </div>
        </transition>
      </div>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router' 
import { useAuthStore } from '@/stores/auth.js'
import { useUiStore }   from '@/stores/ui.js'
import Breadcrumb       from './Breadcrumb.vue'
import AvatarInitials   from '@/components/ui/AvatarInitials.vue'
import { webhooksService } from '@/services/webhooks.service.js'
const router = useRouter()

const auth = useAuthStore()
const ui   = useUiStore()

// ── Campanita: lo que entra por el webhook y lo que falta por llenar (solo administradores) ──
const notifOpen = ref(false)
const notifRef  = ref(null)
const avisos    = ref(null)
let avisosTimer = null
const esAdmin = computed(() => [1, 2].includes(Number(auth.userRole)))

async function cargarAvisos() {
  if (!esAdmin.value) return
  try { avisos.value = await webhooksService.avisos() } catch { /* sin permiso o sin migración: la campana queda en blanco */ }
}
const itemsAvisos = computed(() => {
  const a = avisos.value
  if (!a) return []
  const l = [
    { k: 'nuevos',  n: a.nuevos,            txt: 'empleados nuevos entraron por el webhook',        ico: 'ti-user-plus',      tono: 'ok',   to: '/webhooks' },
    { k: 'ubic',    n: a.sin_ubicacion,     txt: 'empleados nuevos sin ubicación asignada',          ico: 'ti-map-pin-off',    tono: 'warn', to: '/empleados' },
    { k: 'info',    n: a.info_por_llenar,   txt: 'empleados nuevos con información por completar',   ico: 'ti-edit',           tono: 'warn', to: '/empleados' },
    { k: 'rostro',  n: a.sin_rostro,        txt: 'empleados nuevos sin rostro enrolado',             ico: 'ti-face-id-error',  tono: 'info', to: '/empleados' },
    { k: 'err',     n: a.errores,           txt: 'avisos del webhook con error',                     ico: 'ti-alert-triangle', tono: 'bad',  to: '/webhooks' },
    { k: 'coord',   n: a.servicios_sin_coordenadas, txt: 'ubicaciones (servicios) sin coordenadas por llenar', ico: 'ti-map-pin-question', tono: 'warn', to: '/parametros' },
    { k: 'sede',    n: a.checadas_sin_sede, txt: 'checadas esperando sede de Grupo SS',              ico: 'ti-building-off',   tono: 'warn', to: '/webhooks?tab=checadas' },
    { k: 'rech',    n: a.checadas_rechazadas, txt: 'checadas rechazadas por Grupo SS',               ico: 'ti-send-off',       tono: 'bad',  to: '/webhooks?tab=checadas' },
  ]
  return l.filter(x => x.n > 0)
})
const totalAvisos = computed(() => itemsAvisos.value.reduce((t, x) => t + (x.k === 'rostro' ? 0 : x.n), 0))
function toggleNotif() { notifOpen.value = !notifOpen.value; if (notifOpen.value) { profileOpen.value = false; cargarAvisos() } }
function irAviso(to) { notifOpen.value = false; router.push(to) }

const horaAct = computed(() => new Date(ui.ultimaActualizacion).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }))
const profileOpen = ref(false)
const profileRef  = ref(null)

function irA(path) {
  profileOpen.value = false
  router.push(path)
}


function toggleProfile() {
  profileOpen.value = !profileOpen.value
}

function handleLogout() {
  profileOpen.value = false
  auth.logout()
}

function handleClickOutside(e) {
  if (profileRef.value && !profileRef.value.contains(e.target)) {
    profileOpen.value = false
  }
  if (notifRef.value && !notifRef.value.contains(e.target)) {
    notifOpen.value = false
  }
}

function handleKeydown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault()
    ui.openCmdPalette()
  }
  if (e.key === 'Escape') {
    ui.closeCmdPalette()
    ui.closeMetodos()
    profileOpen.value = false
    notifOpen.value = false
  }
}

onMounted(() => {
  cargarAvisos()
  avisosTimer = setInterval(cargarAvisos, 120000)
  document.addEventListener('keydown', handleKeydown)
  document.addEventListener('mousedown', handleClickOutside)
})
onUnmounted(() => {
  clearInterval(avisosTimer)
  document.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('mousedown', handleClickOutside)
})
</script>

<style scoped>
.topbar {
  height: 50px;
  background: var(--bg1);
  border-bottom: 0.5px solid var(--bdr);
  display: flex;
  align-items: center;
  padding: 0 14px;
  gap: 10px;
  flex-shrink: 0;
}
.search-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg2);
  border: 0.5px solid var(--bdr2);
  border-radius: 8px;
  padding: 6px 10px;
  cursor: pointer;
  color: var(--tx2);
  font-size: 12px;
  transition: border .15s;
  max-width: 280px;
  flex: 1;
}
.search-trigger:hover { border-color: var(--acc); }
.search-trigger i { font-size: 15px; }
.kb {
  font-size: 10px;
  background: var(--bg3);
  border: 0.5px solid var(--bdr2);
  border-radius: 4px;
  padding: 1px 5px;
  color: var(--tx3);
  margin-left: auto;
  font-family: inherit;
}
.topbar-right {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.tb-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--bg2);
  border: 0.5px solid var(--bdr);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--tx1);
  font-size: 17px;
  transition: all .15s;
  position: relative;
}
.tb-btn:hover { background: var(--bg3); color: var(--tx0); }
.notif-wrap { position: relative; }
.notif-num {
  min-width: 16px; height: 16px; padding: 0 4px; box-sizing: border-box;
  background: var(--red); color: #fff; border-radius: 9px; font-size: 10px; font-weight: 700;
  display: grid; place-items: center; position: absolute; top: -5px; right: -5px; border: 1.5px solid var(--bg1);
}
.notif-dropdown {
  position: absolute; top: calc(100% + 8px); right: 0; width: 320px;
  background: var(--bg1); border: 0.5px solid var(--bdr2); border-radius: 12px; overflow: hidden; z-index: 9000; padding: 6px 0;
}
.nd-hdr { display: flex; flex-direction: column; gap: 2px; padding: 10px 14px 8px; border-bottom: 0.5px solid var(--bdr); }
.nd-hdr b { font-size: 13px; color: var(--tx0); font-weight: 600; } .nd-sub { font-size: 11px; color: var(--tx3); }
.nd-vacio { display: flex; align-items: center; gap: 8px; padding: 18px 14px; font-size: 12px; color: var(--tx2); } .nd-vacio i { color: var(--grn); font-size: 18px; }
.nd-item { display: flex; align-items: center; gap: 10px; padding: 10px 14px; cursor: pointer; font-size: 12px; color: var(--tx1); }
.nd-item:hover { background: var(--bg2); } .nd-item b { color: var(--tx0); font-size: 13px; }
.nd-txt { flex: 1; line-height: 1.35; } .nd-go { color: var(--tx3); font-size: 14px; }
.nd-ico { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; font-size: 16px; flex: none; }
.nd-ico.ok { background: var(--grn-dim); color: var(--grn); } .nd-ico.warn { background: var(--amb-dim); color: var(--amb); }
.nd-ico.bad { background: var(--red-dim); color: var(--red); } .nd-ico.info { background: var(--acc-dim); color: var(--acc); }

/* PROFILE */
.profile-wrap {
  position: relative;
}
.user-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px 4px 4px;
  border-radius: 20px;
  background: var(--bg2);
  border: 0.5px solid var(--bdr);
  cursor: pointer;
  font-size: 12px;
  color: var(--tx0);
  transition: background .15s;
  user-select: none;
}
.user-chip:hover { background: var(--bg3); }
.chip-arrow {
  font-size: 13px;
  color: var(--tx2);
  transition: transform .2s;
}
.chip-arrow.rotated { transform: rotate(180deg); }

.profile-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 240px;
  background: var(--bg1);
  border: 0.5px solid var(--bdr2);
  border-radius: 12px;
  overflow: hidden;
  z-index: 9000;
  padding: 6px 0;
}
.pd-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
}
.pd-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.pd-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--tx0);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pd-role {
  font-size: 10px;
  color: var(--acc);
  background: var(--acc-dim);
  padding: 1px 6px;
  border-radius: 20px;
  display: inline-block;
  width: fit-content;
}
.pd-correo {
  font-size: 11px;
  color: var(--tx2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pd-divider {
  height: 0.5px;
  background: var(--bdr);
  margin: 4px 0;
}
.pd-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px;
  font-size: 13px;
  color: var(--tx1);
  cursor: pointer;
  transition: background .12s;
}
.pd-item i { font-size: 16px; }
.pd-item:hover { background: var(--bg2); color: var(--tx0); }
.pd-item.danger { color: var(--red); }
.pd-item.danger:hover { background: var(--red-dim); }

/* Dropdown animation */
.dropdown-enter-active { transition: all .15s ease; }
.dropdown-leave-active { transition: all .1s ease; }
.dropdown-enter-from  { opacity: 0; transform: translateY(-6px); }
.dropdown-leave-to    { opacity: 0; transform: translateY(-6px); }

/* RESPONSIVE */
@media (max-width: 768px) {
  .search-trigger {
    max-width: 36px;
    min-width: 36px;
    padding: 0;
    justify-content: center;
    border-radius: 8px;
  }
  .search-trigger span,
  .search-trigger .kb { display: none; }
  .user-chip-name { display: none; }
  .user-chip { padding: 4px; border-radius: 50%; }
  .chip-arrow { display: none; }
}

@media (max-width: 768px) {
  /* Ocultar algunos botones en móvil para no saturar */
  .topbar-right .tb-btn:not(.notif-btn) { display: none; }
  /* Mostrar solo notificaciones y perfil */
  .topbar-right { gap: 4px; }
}
.tb-btn.spinning i { animation: tb-spin .8s linear infinite; }
@keyframes tb-spin { to { transform: rotate(360deg); } }
</style>