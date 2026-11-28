<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { biometricosService as svc } from '@/services/biometricos.service'

const route = useRoute()
const router = useRouter()
const hoy = new Date().toISOString().slice(0, 10)
const desde = ref(hoy)
const hasta = ref(hoy)
const q = ref('')
const idEquipo = ref(route.query.equipo ? String(route.query.equipo) : '')
const sinAsignar = ref(false)
const equipos = ref([])
const filas = ref([])
const cargando = ref(false)
const error = ref('')
const truncado = ref(false)
const consultado = ref(false)

async function consultar() {
  cargando.value = true; error.value = ''
  try {
    const r = await svc.marcaciones({
      desde: desde.value, hasta: hasta.value, q: q.value,
      id_equipo: idEquipo.value || undefined, sin_asignar: sinAsignar.value ? 1 : undefined,
    })
    filas.value = r.data || []; truncado.value = !!r.truncado; consultado.value = true
  } catch (e) {
    filas.value = []
    error.value = e?.response?.data?.message || 'No se pudo consultar'
  } finally { cargando.value = false }
}
function rango(dias) {
  const f = new Date(); hasta.value = f.toISOString().slice(0, 10)
  f.setDate(f.getDate() - dias); desde.value = f.toISOString().slice(0, 10)
  consultar()
}

const sinLigar = computed(() => filas.value.filter(f => !f.id_empleado).length)
const personas = computed(() => new Set(filas.value.map(f => f.empleado_no)).size)
const hora = v => v ? String(v).slice(11, 19) : ''
const dia = v => v ? String(v).slice(0, 10) : ''
const metodo = m => ({ faceOrFpOrCardOrPw: 'Rostro / huella / tarjeta', face: 'Rostro', fp: 'Huella', card: 'Tarjeta', pw: 'Contraseña' }[m] || m || '')
const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()

async function exportar() {
  const XLSX = await import('xlsx')
  const datos = filas.value.map(f => ({
    Fecha: dia(f.fecha_evento), Hora: hora(f.fecha_evento), 'No. empleado': f.numero || '', Empleado: f.empleado || '',
    'Nombre en el equipo': f.nombre_equipo || '', 'ID equipo': f.empleado_no, Equipo: f.equipo || '', Método: metodo(f.metodo),
    Ligado: f.id_empleado ? 'Sí' : 'No',
  }))
  const ws = XLSX.utils.json_to_sheet(datos)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Marcaciones')
  XLSX.writeFile(wb, `biometrico_marcaciones_${desde.value}_${hasta.value}.xlsx`)
}

// En vivo: vuelve a consultar cada 30 segundos (sin parpadeo de carga)
const enVivo = ref(false)
let timer = null
async function refrescar() {
  if (cargando.value) return
  try {
    const r = await svc.marcaciones({
      desde: desde.value, hasta: hasta.value, q: q.value,
      id_equipo: idEquipo.value || undefined, sin_asignar: sinAsignar.value ? 1 : undefined,
    })
    filas.value = r.data || []; truncado.value = !!r.truncado
  } catch { /* se reintenta en el siguiente ciclo */ }
}
watch(enVivo, v => {
  clearInterval(timer); timer = null
  if (v) { hasta.value = hoy; refrescar(); timer = setInterval(refrescar, 30000) }
})
onUnmounted(() => clearInterval(timer))

onMounted(async () => {
  try { equipos.value = await svc.equipos() } catch { /* sin migración */ }
  consultar()
})
</script>

<template>
  <div class="bm-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Marcaciones del biométrico</h1>
        <p class="view-sub">Quién marcó en los equipos Hikvision. Las filas en ámbar son personas del equipo cuyo número aún no está asignado como <b>ID biométrico</b> en SIAG.</p>
      </div>
      <div class="acc">
        <label class="vivo" :class="{ on: enVivo }"><input type="checkbox" v-model="enVivo" /><span class="punto"></span> En vivo</label>
        <button class="btn-sm" @click="router.push('/biometricos-asistencia')"><i class="ti ti-fingerprint"></i> Asistencia unificada</button>
        <button class="btn-sm" @click="router.push('/biometricos-equipos')"><i class="ti ti-device-desktop-analytics"></i> Equipos</button>
        <button class="btn-sm" @click="exportar" :disabled="!filas.length"><i class="ti ti-file-spreadsheet"></i> Exportar Excel</button>
      </div>
    </div>

    <div class="sec filtros">
      <div class="chips">
        <button class="chip" @click="rango(0)">Hoy</button>
        <button class="chip" @click="rango(1)">Ayer y hoy</button>
        <button class="chip" @click="rango(6)">7 días</button>
        <button class="chip" @click="rango(29)">30 días</button>
      </div>
      <div class="barra">
        <label>Desde<input class="inp" type="date" v-model="desde" /></label>
        <label>Hasta<input class="inp" type="date" v-model="hasta" /></label>
        <label>Equipo
          <select class="inp" v-model="idEquipo">
            <option value="">Todos</option>
            <option v-for="e in equipos" :key="e.id" :value="String(e.id)">{{ e.nombre }}</option>
          </select>
        </label>
        <label class="grow">Buscar<input class="inp" v-model="q" placeholder="Empleado, número o ID del equipo" @keydown.enter="consultar" /></label>
        <label class="chk"><input type="checkbox" v-model="sinAsignar" /> Solo sin ligar</label>
        <button class="btn" @click="consultar" :disabled="cargando"><i class="ti" :class="cargando ? 'ti-loader-2 girar' : 'ti-search'"></i>{{ cargando ? 'Consultando…' : 'Consultar' }}</button>
      </div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>
    <p v-if="truncado" class="aviso warn"><i class="ti ti-alert-triangle"></i> Hay más de 5,000 marcaciones; se muestran las más recientes. Acota el rango de fechas.</p>

    <div v-if="filas.length" class="kpis">
      <div class="kpi info"><span class="kpi-n">{{ filas.length.toLocaleString('es-MX') }}</span><span class="kpi-l">Marcaciones</span></div>
      <div class="kpi"><span class="kpi-n">{{ personas }}</span><span class="kpi-l">Personas</span></div>
      <div class="kpi" :class="sinLigar ? 'warn' : 'ok'"><span class="kpi-n">{{ sinLigar }}</span><span class="kpi-l">Sin ligar a un empleado</span></div>
    </div>

    <div class="sec">
      <div v-if="cargando && !filas.length" class="skeleton-wrap"><div v-for="n in 5" :key="n" class="skeleton-row"></div></div>
      <div v-else-if="consultado && !filas.length && !error" class="vacio">
        <i class="ti ti-fingerprint-off"></i>
        <b>Sin marcaciones en ese rango</b>
        <span>Prueba con otras fechas u otro equipo.</span>
      </div>
      <div v-else-if="filas.length" class="table-wrap">
        <table>
          <thead><tr><th>Empleado</th><th>Fecha</th><th>Hora</th><th>ID equipo</th><th>Equipo</th><th>Método</th></tr></thead>
          <tbody>
            <tr v-for="f in filas" :key="f.id" :class="{ sin: !f.id_empleado }">
              <td>
                <div class="persona">
                  <span class="av" :class="{ sin: !f.id_empleado }">{{ iniciales(f.empleado || f.nombre_equipo) }}</span>
                  <div>
                    <div class="strong">{{ f.empleado || f.nombre_equipo || 'Sin nombre' }}</div>
                    <div class="sub">{{ f.id_empleado ? 'No. ' + f.numero : 'Sin ligar en SIAG' }}</div>
                  </div>
                </div>
              </td>
              <td>{{ dia(f.fecha_evento) }}</td>
              <td><b class="hora">{{ hora(f.fecha_evento) }}</b></td>
              <td class="mono">{{ f.empleado_no }}</td>
              <td>{{ f.equipo || '—' }}</td>
              <td><span class="pill mute">{{ metodo(f.metodo) || '—' }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bm-view { display: flex; flex-direction: column; gap: 14px; }
.view-header { display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap; justify-content: space-between; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); margin: 0; }
.view-sub { font-size: 12px; color: var(--tx2); margin: 4px 0 0; max-width: 640px; line-height: 1.5; } .view-sub b { color: var(--tx1); }
.acc { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.vivo { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; color: var(--tx2); cursor: pointer; padding: 6px 12px; border-radius: 20px; border: 0.5px solid var(--bdr2); background: var(--bg1); }
.vivo input { display: none; } .vivo.on { color: var(--grn); border-color: var(--grn); background: var(--grn-dim); }
.punto { width: 8px; height: 8px; border-radius: 50%; background: var(--tx3); } .vivo.on .punto { background: var(--grn); animation: pulse 1.2s ease-in-out infinite; }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.filtros { padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow: visible; }
.chips { display: flex; gap: 6px; flex-wrap: wrap; }
.chip { background: var(--bg2); border: 0.5px solid var(--bdr2); color: var(--tx1); border-radius: 20px; padding: 5px 13px; font-size: 12px; cursor: pointer; font-family: inherit; }
.chip:hover { background: var(--acc-dim); color: var(--acc); border-color: var(--acc); }
.barra { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.barra label { display: flex; flex-direction: column; font-size: 11px; color: var(--tx2); gap: 4px; } .grow { flex: 1; min-width: 220px; }
.inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 8px 10px; font-size: 13px; color: var(--tx0); outline: none; font-family: inherit; }
.inp:focus { border-color: var(--acc); }
.chk { flex-direction: row !important; align-items: center; gap: 6px !important; padding-bottom: 8px; font-size: 12px !important; color: var(--tx1) !important; }
.kpis { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; }
.kpi { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
.kpi-n { font-size: 22px; font-weight: 600; color: var(--tx0); } .kpi-l { font-size: 11px; color: var(--tx2); }
.kpi.info .kpi-n { color: var(--acc); } .kpi.ok .kpi-n { color: var(--grn); } .kpi.warn .kpi-n { color: var(--amb); }
.table-wrap { overflow: auto; max-height: 64vh; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { position: sticky; top: 0; background: var(--bg1); text-align: left; padding: 10px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); white-space: nowrap; }
td { padding: 9px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); vertical-align: middle; }
tbody tr:hover { background: var(--bg2); } tr.sin td:first-child { box-shadow: inset 3px 0 0 var(--amb); }
.persona { display: flex; align-items: center; gap: 10px; }
.av { width: 32px; height: 32px; border-radius: 50%; background: var(--acc-dim); color: var(--acc); display: grid; place-items: center; font-size: 11px; font-weight: 600; flex: none; }
.av.sin { background: var(--amb-dim); color: var(--amb); }
.strong { color: var(--tx0); font-weight: 500; } .sub { font-size: 11px; color: var(--tx3); margin-top: 1px; }
.hora { color: var(--tx0); font-variant-numeric: tabular-nums; } .mono { font-family: ui-monospace, monospace; font-size: 12px; }
.pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 3px 9px; border-radius: 20px; white-space: nowrap; }
.pill.mute { background: var(--bg3); color: var(--tx2); }
.btn { display: inline-flex; align-items: center; gap: 7px; background: var(--acc); color: #fff; border: 0; border-radius: 9px; padding: 9px 16px; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit; }
.btn:hover { background: var(--acc2); } .btn:disabled { opacity: .45; cursor: default; }
.btn-sm { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: var(--bg1); font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.btn-sm:hover { background: var(--bg3); color: var(--tx0); } .btn-sm:disabled { opacity: .45; cursor: default; }
.girar { animation: girar 1s linear infinite; } @keyframes girar { to { transform: rotate(360deg); } }
.aviso { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0; }
.aviso.bad { background: var(--red-dim); color: var(--red); } .aviso.warn { background: var(--amb-dim); color: var(--amb); }
.vacio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 46px 20px; color: var(--tx3); text-align: center; }
.vacio i { font-size: 34px; } .vacio b { color: var(--tx1); font-size: 14px; } .vacio span { font-size: 12px; }
.skeleton-wrap { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.skeleton-row { height: 38px; background: var(--bg2); border-radius: 8px; animation: pulse 1.5s ease-in-out infinite; }
@media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } }
</style>
