<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { biometricosService as svc } from '@/services/biometricos.service'

const router = useRouter()
const equipos = ref([])
const cargando = ref(false)
const error = ref('')
const modal = ref(false)
const guardando = ref(false)
const errModal = ref('')
const vacio = () => ({ id: null, nombre: '', mac: '', ip: '', modelo: '', serie: '', ubicacion: '', notas: '', activo: true })
const form = ref(vacio())

async function cargar() {
  cargando.value = true; error.value = ''
  try { equipos.value = await svc.equipos() }
  catch (e) { error.value = e?.response?.data?.message || 'No se pudieron cargar los equipos' }
  finally { cargando.value = false }
}

function nuevo() { form.value = vacio(); errModal.value = ''; modal.value = true }
function editar(e) {
  form.value = { id: e.id, nombre: e.nombre || '', mac: e.mac || '', ip: e.ip || '', modelo: e.modelo || '', serie: e.serie || '', ubicacion: e.ubicacion || '', notas: e.notas || '', activo: !!Number(e.activo) }
  errModal.value = ''; modal.value = true
}
async function guardar() {
  if (!form.value.nombre.trim()) { errModal.value = 'Ponle un nombre al equipo'; return }
  guardando.value = true; errModal.value = ''
  try {
    if (form.value.id) await svc.actualizarEquipo(form.value.id, form.value)
    else await svc.crearEquipo(form.value)
    modal.value = false
    await cargar()
  } catch (e) { errModal.value = e?.response?.data?.message || 'No se pudo guardar' }
  finally { guardando.value = false }
}
function verMarcaciones(e) { router.push({ path: '/biometricos-marcaciones', query: { equipo: e.id } }) }

// Activo = tuvo un evento en los últimos 15 minutos. Los equipos solo avisan cuando alguien marca,
// así que "sin actividad reciente" no significa que esté apagado.
function estado(e) {
  if (!Number(e.activo)) return ['off', 'Inactivo']
  if (!e.ultimo_evento_at) return ['mute', 'Sin eventos']
  const min = (Date.now() - new Date(String(e.ultimo_evento_at).replace(' ', 'T')).getTime()) / 60000
  return min <= 15 ? ['ok', 'Activo'] : ['warn', 'Sin actividad reciente']
}
const fmtFecha = v => v ? String(v).slice(0, 16).replace('T', ' ') : '—'
const total = computed(() => ({
  equipos: equipos.value.length,
  activos: equipos.value.filter(e => Number(e.activo)).length,
  hoy: equipos.value.reduce((s, e) => s + Number(e.marcaciones_hoy || 0), 0),
  personas: equipos.value.reduce((s, e) => s + Number(e.personas_hoy || 0), 0),
}))
onMounted(cargar)
</script>

<template>
  <div class="be-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Equipos biométricos</h1>
        <p class="view-sub">Los equipos Hikvision se registran solos con su primera marcación. Aquí les pones nombre y ubicación, o los das de alta a mano.</p>
      </div>
      <div class="acc">
        <button class="btn-sm" @click="router.push('/biometricos-asistencia')"><i class="ti ti-fingerprint"></i> Asistencia unificada</button>
        <button class="btn-sm" @click="router.push('/biometricos-marcaciones')"><i class="ti ti-list-details"></i> Ver marcaciones</button>
        <button class="btn-sm" @click="cargar" :disabled="cargando"><i class="ti ti-refresh" :class="{ girar: cargando }"></i> Actualizar</button>
        <button class="btn" @click="nuevo"><i class="ti ti-plus"></i> Nuevo equipo</button>
      </div>
    </div>

    <div class="kpis">
      <div class="kpi info"><span class="kpi-n">{{ total.equipos }}</span><span class="kpi-l">Equipos</span></div>
      <div class="kpi ok"><span class="kpi-n">{{ total.activos }}</span><span class="kpi-l">Activos</span></div>
      <div class="kpi"><span class="kpi-n">{{ total.hoy }}</span><span class="kpi-l">Marcaciones hoy</span></div>
      <div class="kpi"><span class="kpi-n">{{ total.personas }}</span><span class="kpi-l">Personas hoy</span></div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>

    <div class="sec">
      <div v-if="cargando && !equipos.length" class="skeleton-wrap"><div v-for="n in 3" :key="n" class="skeleton-row"></div></div>
      <div v-else-if="!equipos.length && !error" class="vacio">
        <i class="ti ti-device-desktop-off"></i>
        <b>Aún no hay equipos</b>
        <span>Aparecerán cuando llegue la primera marcación, o agrégalos con “Nuevo equipo”.</span>
      </div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr><th>Equipo</th><th>Ubicación</th><th>MAC / IP</th><th>Modelo</th><th>Estado</th><th>Último evento</th><th>Hoy</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-for="e in equipos" :key="e.id" :class="{ inactivo: !Number(e.activo) }">
              <td>
                <div class="strong">{{ e.nombre }}<span v-if="Number(e.auto_registrado)" class="tag">auto</span></div>
                <div class="sub">{{ e.serie ? 'Serie ' + e.serie : '' }}</div>
              </td>
              <td>{{ e.ubicacion || '—' }}</td>
              <td><div class="mono">{{ e.mac || '—' }}</div><div class="sub mono">{{ e.ip || '' }}</div></td>
              <td>{{ e.modelo || '—' }}</td>
              <td><span class="pill" :class="estado(e)[0]">{{ estado(e)[1] }}</span></td>
              <td>{{ fmtFecha(e.ultimo_evento_at) }}</td>
              <td><b class="strong">{{ e.marcaciones_hoy }}</b> <span class="sub">({{ e.personas_hoy }} pers.)</span></td>
              <td class="ac">
                <button class="btn-sm" @click="verMarcaciones(e)" title="Ver marcaciones"><i class="ti ti-list-details"></i></button>
                <button class="btn-sm" @click="editar(e)"><i class="ti ti-pencil"></i> Editar</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="modal" class="overlay" @click.self="modal = false">
      <div class="modal">
        <div class="m-head">
          <h2><i class="ti ti-device-desktop-analytics"></i> {{ form.id ? 'Editar equipo' : 'Nuevo equipo' }}</h2>
          <button class="x" @click="modal = false"><i class="ti ti-x"></i></button>
        </div>
        <div class="m-body">
          <label>Nombre<input class="inp" v-model="form.nombre" placeholder="Ej. Entrada principal" /></label>
          <label>Ubicación<input class="inp" v-model="form.ubicacion" placeholder="Servicio, zona o dirección" /></label>
          <div class="fila">
            <label>MAC<input class="inp mono" v-model="form.mac" placeholder="a4:d5:c2:39:f5:bb" /></label>
            <label>IP<input class="inp mono" v-model="form.ip" placeholder="192.168.2.196" /></label>
          </div>
          <div class="fila">
            <label>Modelo<input class="inp" v-model="form.modelo" /></label>
            <label>No. de serie<input class="inp" v-model="form.serie" /></label>
          </div>
          <label>Notas<input class="inp" v-model="form.notas" /></label>
          <label class="chk"><input type="checkbox" v-model="form.activo" /> Equipo activo</label>
          <p class="hint"><i class="ti ti-info-circle"></i> La MAC es lo que liga las marcaciones a este equipo. Viene en cada evento (<code>macAddress</code>).</p>
          <p v-if="errModal" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ errModal }}</p>
        </div>
        <div class="m-pie">
          <button class="btn-sm" @click="modal = false">Cancelar</button>
          <button class="btn" @click="guardar" :disabled="guardando"><i class="ti ti-device-floppy"></i>{{ guardando ? 'Guardando…' : 'Guardar' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.be-view { display: flex; flex-direction: column; gap: 14px; }
.view-header { display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap; justify-content: space-between; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); margin: 0; }
.view-sub { font-size: 12px; color: var(--tx2); margin: 4px 0 0; max-width: 560px; line-height: 1.5; }
.acc { display: flex; gap: 8px; flex-wrap: wrap; }
.kpis { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; }
.kpi { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
.kpi-n { font-size: 22px; font-weight: 600; color: var(--tx0); } .kpi-l { font-size: 11px; color: var(--tx2); }
.kpi.ok .kpi-n { color: var(--grn); } .kpi.info .kpi-n { color: var(--acc); }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { text-align: left; padding: 10px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); white-space: nowrap; }
td { padding: 11px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); vertical-align: middle; }
tbody tr:hover { background: var(--bg2); } tr.inactivo td { opacity: .6; }
.strong { color: var(--tx0); font-weight: 500; } .sub { font-size: 11px; color: var(--tx3); margin-top: 2px; }
.mono { font-family: ui-monospace, monospace; font-size: 12px; }
.tag { margin-left: 8px; font-size: 10px; background: var(--acc-dim); color: var(--acc); border-radius: 6px; padding: 1px 7px; font-weight: 500; }
.pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 3px 10px; border-radius: 20px; white-space: nowrap; }
.pill.ok { background: var(--grn-dim); color: var(--grn); } .pill.warn { background: var(--amb-dim); color: var(--amb); }
.pill.off { background: var(--red-dim); color: var(--red); } .pill.mute { background: var(--bg3); color: var(--tx2); }
.ac { white-space: nowrap; display: flex; gap: 6px; }
.btn { display: inline-flex; align-items: center; gap: 7px; background: var(--acc); color: #fff; border: 0; border-radius: 9px; padding: 9px 16px; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit; }
.btn:hover { background: var(--acc2); } .btn:disabled { opacity: .45; cursor: default; }
.btn-sm { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: var(--bg1); font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.btn-sm:hover { background: var(--bg3); color: var(--tx0); }
.girar { animation: girar 1s linear infinite; } @keyframes girar { to { transform: rotate(360deg); } }
.aviso { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0; }
.aviso.bad { background: var(--red-dim); color: var(--red); }
.vacio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 46px 20px; color: var(--tx3); text-align: center; }
.vacio i { font-size: 34px; color: var(--tx3); } .vacio b { color: var(--tx1); font-size: 14px; } .vacio span { font-size: 12px; }
.skeleton-wrap { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.skeleton-row { height: 38px; background: var(--bg2); border-radius: 8px; animation: pulse 1.5s ease-in-out infinite; }
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; z-index: 200; padding: 16px; }
.modal { background: var(--bg1); border: 0.5px solid var(--bdr2); border-radius: 14px; width: min(540px, 100%); max-height: 92vh; display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(0,0,0,.4); }
.m-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-bottom: 0.5px solid var(--bdr); }
.m-head h2 { margin: 0; font-size: 16px; font-weight: 600; color: var(--tx0); display: flex; align-items: center; gap: 8px; } .m-head h2 i { color: var(--acc); }
.x { background: none; border: 0; color: var(--tx2); cursor: pointer; font-size: 18px; border-radius: 6px; padding: 4px; } .x:hover { background: var(--bg3); color: var(--tx0); }
.m-body { padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; overflow: auto; }
.m-body label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--tx2); flex: 1; }
.inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 9px 11px; font-size: 13px; color: var(--tx0); outline: none; font-family: inherit; }
.inp:focus { border-color: var(--acc); }
.fila { display: flex; gap: 12px; } .chk { flex-direction: row !important; align-items: center; gap: 8px !important; color: var(--tx1) !important; font-size: 13px !important; }
.hint { margin: 0; font-size: 12px; color: var(--tx3); display: flex; gap: 6px; align-items: flex-start; line-height: 1.5; }
.hint code { background: var(--bg2); padding: 1px 5px; border-radius: 4px; color: var(--tx1); }
.m-pie { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 18px; border-top: 0.5px solid var(--bdr); }
@media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } .fila { flex-direction: column; } }
</style>
