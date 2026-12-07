<script setup>
import { ref, computed } from 'vue'
import { lectorBiometricoService as svc } from '@/services/lectorBiometrico.service'
import { fechaLocal } from '@/utils/fechaLocal'

const hoy = fechaLocal()
const hace7 = fechaLocal(new Date(Date.now() - 6 * 864e5))
const desde = ref(hace7)
const hasta = ref(hoy)
const q = ref('')
const modo = ref('resumen') // resumen = primera y última del día | detalle = todos los movimientos
const filas = ref([])
const cargando = ref(false)
const error = ref('')
const truncado = ref(false)
const consultado = ref(false)

async function consultar() {
  cargando.value = true; error.value = ''
  try {
    const r = await svc.registros({ desde: desde.value, hasta: hasta.value, q: q.value, modo: modo.value })
    filas.value = r.data || []; truncado.value = !!r.truncado; consultado.value = true
  } catch (e) {
    filas.value = []
    error.value = e?.response?.data?.message || e?.response?.data?.error || 'No se pudo consultar'
  } finally { cargando.value = false }
}
function cambiarModo(m) { modo.value = m; consultar() }

const cols = computed(() => modo.value === 'resumen'
  ? [['Fecha', 'fecha'], ['No. empleado', 'numero'], ['Empleado', 'empleado'], ['Ubicación', 'ubicacion'], ['ID lector', 'id_biometrico'], ['Primera entrada', 'primera'], ['Última salida', 'ultima'], ['Marcaciones', 'marcaciones']]
  : [['Fecha', 'fecha'], ['Hora', 'hora'], ['No. empleado', 'numero'], ['Empleado', 'empleado'], ['Ubicación', 'ubicacion'], ['ID lector', 'id_biometrico']])

// Si solo hubo una marcación en el día, no hay "última salida" real
const celda = (f, k) => (modo.value === 'resumen' && k === 'ultima' && Number(f.marcaciones) < 2) ? '—' : (f[k] ?? '')
const esHora = k => k === 'primera' || k === 'ultima' || k === 'hora'

async function exportar() {
  const XLSX = await import('xlsx')
  const datos = filas.value.map(f => Object.fromEntries(cols.value.map(([t, k]) => [t, celda(f, k)])))
  const ws = XLSX.utils.json_to_sheet(datos)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, modo.value === 'resumen' ? 'Primera y última' : 'Movimientos')
  XLSX.writeFile(wb, `lector_${modo.value === 'resumen' ? 'primera_ultima' : 'movimientos'}_${desde.value}_${hasta.value}.xlsx`)
}
</script>

<template>
  <div class="lr">
    <div class="sec filtros">
      <div class="barra">
        <label>Desde<input class="inp" type="date" v-model="desde" /></label>
        <label>Hasta<input class="inp" type="date" v-model="hasta" /></label>
        <label class="grow">Buscar<input class="inp" v-model="q" placeholder="Empleado, número o ID lector" @keydown.enter="consultar" /></label>
        <button class="btn" @click="consultar" :disabled="cargando"><i class="ti" :class="cargando ? 'ti-loader-2 girar' : 'ti-search'"></i>{{ cargando ? 'Consultando…' : 'Consultar' }}</button>
        <button class="btn-sm" @click="exportar" :disabled="!filas.length"><i class="ti ti-file-spreadsheet"></i> Exportar Excel</button>
      </div>
      <div class="modos">
        <button :class="{ on: modo === 'resumen' }" @click="cambiarModo('resumen')">Primera entrada y última salida del día</button>
        <button :class="{ on: modo === 'detalle' }" @click="cambiarModo('detalle')">Todos los movimientos</button>
      </div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>
    <p v-if="truncado" class="aviso warn"><i class="ti ti-alert-triangle"></i> Hay más de 20,000 filas; se muestran las primeras. Acota el rango de fechas.</p>

    <div class="sec">
      <div v-if="cargando && !filas.length" class="skeleton-wrap"><div v-for="n in 4" :key="n" class="skeleton-row"></div></div>
      <div v-else-if="consultado && !filas.length && !error" class="vacio">
        <i class="ti ti-fingerprint-off"></i><b>Sin movimientos del lector en ese rango</b>
        <span>Solo aparecen empleados con ID biométrico asignado.</span>
      </div>
      <div v-else-if="filas.length" class="table-wrap">
        <div class="cuenta">{{ filas.length.toLocaleString('es-MX') }} fila(s)</div>
        <table>
          <thead><tr><th v-for="c in cols" :key="c[1]">{{ c[0] }}</th></tr></thead>
          <tbody>
            <tr v-for="(f, i) in filas" :key="i">
              <td v-for="c in cols" :key="c[1]" :class="{ hora: esHora(c[1]), strong: c[1] === 'empleado', mono: c[1] === 'id_biometrico' || c[1] === 'numero' }">{{ celda(f, c[1]) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lr { display: flex; flex-direction: column; gap: 14px; }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.filtros { padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow: visible; }
.barra { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.barra label { display: flex; flex-direction: column; font-size: 11px; color: var(--tx2); gap: 4px; } .grow { flex: 1; min-width: 220px; }
.inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 8px 10px; font-size: 13px; color: var(--tx0); outline: none; font-family: inherit; }
.inp:focus { border-color: var(--acc); }
.modos { display: flex; gap: 6px; flex-wrap: wrap; }
.modos button { background: var(--bg2); border: 0.5px solid var(--bdr2); color: var(--tx1); border-radius: 20px; padding: 6px 14px; font-size: 12px; cursor: pointer; font-family: inherit; }
.modos button:hover { background: var(--bg3); color: var(--tx0); }
.modos button.on { background: var(--acc-dim); color: var(--acc); border-color: var(--acc); font-weight: 600; }
.table-wrap { overflow: auto; max-height: 64vh; }
.cuenta { padding: 10px 14px 0; font-size: 12px; color: var(--tx3); }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { position: sticky; top: 0; background: var(--bg1); text-align: left; padding: 10px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); white-space: nowrap; }
td { padding: 9px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); }
tbody tr:hover td { background: var(--bg2); }
td.hora { color: var(--tx0); font-weight: 600; font-variant-numeric: tabular-nums; } td.strong { color: var(--tx0); font-weight: 500; }
td.mono { font-family: ui-monospace, monospace; font-size: 12px; }
.btn { display: inline-flex; align-items: center; gap: 7px; background: var(--acc); color: #fff; border: 0; border-radius: 9px; padding: 9px 16px; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit; }
.btn:hover { background: var(--acc2); } .btn:disabled { opacity: .45; cursor: default; }
.btn-sm { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: var(--bg1); font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.btn-sm:hover { background: var(--bg3); color: var(--tx0); } .btn-sm:disabled { opacity: .45; cursor: default; }
.girar { animation: girar 1s linear infinite; } @keyframes girar { to { transform: rotate(360deg); } }
.aviso { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0; }
.aviso.bad { background: var(--red-dim); color: var(--red); } .aviso.warn { background: var(--amb-dim); color: var(--amb); }
.vacio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 46px 20px; color: var(--tx3); text-align: center; }
.vacio i { font-size: 34px; } .vacio b { color: var(--tx1); font-size: 14px; } .vacio span { font-size: 12px; }
.skeleton-wrap { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.skeleton-row { height: 38px; background: var(--bg2); border-radius: 8px; animation: pulse 1.5s ease-in-out infinite; }
</style>
