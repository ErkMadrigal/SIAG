<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { biometricosService as svc } from '@/services/biometricos.service'

const router = useRouter()
const hoy = new Date().toISOString().slice(0, 10)
const desde = ref(hoy)
const hasta = ref(hoy)
const q = ref('')
const origen = ref('')
const filas = ref([])
const resumen = ref(null)
const cargando = ref(false)
const error = ref('')
const truncado = ref(false)
const consultado = ref(false)

async function consultar() {
  cargando.value = true; error.value = ''
  try {
    const r = await svc.asistencia({ desde: desde.value, hasta: hasta.value, q: q.value, origen: origen.value || undefined })
    filas.value = r.data || []; resumen.value = r.resumen || null; truncado.value = !!r.truncado; consultado.value = true
  } catch (e) {
    filas.value = []; resumen.value = null
    error.value = e?.response?.data?.message || 'No se pudo consultar'
  } finally { cargando.value = false }
}
function rango(dias) {
  const f = new Date(); hasta.value = f.toISOString().slice(0, 10)
  f.setDate(f.getDate() - dias); desde.value = f.toISOString().slice(0, 10)
  consultar()
}
function filtrarOrigen(o) { origen.value = origen.value === o ? '' : o; consultar() }

const hm = v => v ? String(v).slice(0, 5) : '—'
const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
const etiquetaOrigen = { ambos: 'Biométrico y app', biometrico: 'Solo biométrico', app: 'Solo app' }
const claseOrigen = { ambos: 'ok', biometrico: 'info', app: 'warn' }
// Positivo = la app registró después que el biométrico
function textoDif(d) {
  if (d === null || d === undefined) return '—'
  if (d === 0) return 'Igual'
  return (d > 0 ? '+' : '') + d + ' min'
}
const grande = d => d !== null && d !== undefined && Math.abs(d) > 15

async function exportar() {
  const XLSX = await import('xlsx')
  const datos = filas.value.map(f => ({
    Fecha: f.fecha, 'No. empleado': f.numero, Empleado: f.empleado || '', Ubicación: f.ubicacion || '',
    'Entrada (consolidada)': hm(f.entrada) === '—' ? '' : hm(f.entrada), 'Salida (consolidada)': hm(f.salida) === '—' ? '' : hm(f.salida),
    'Biométrico primera': f.bio_primera ? hm(f.bio_primera) : '', 'Biométrico última': f.bio_marcaciones > 1 ? hm(f.bio_ultima) : '',
    'Marcaciones biométrico': f.bio_marcaciones, 'App entrada': f.app_entrada ? hm(f.app_entrada) : '', 'App salida': f.app_salida ? hm(f.app_salida) : '',
    'Diferencia entrada (min)': f.dif_entrada_min ?? '', Origen: etiquetaOrigen[f.origen],
  }))
  const ws = XLSX.utils.json_to_sheet(datos)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Asistencia')
  XLSX.writeFile(wb, `asistencia_biometrico_app_${desde.value}_${hasta.value}.xlsx`)
}

const kp = computed(() => resumen.value || { personas: 0, filas: 0, ambos: 0, biometrico: 0, app: 0, con_diferencia: 0 })
onMounted(consultar)
</script>

<template>
  <div class="ba-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Asistencia unificada</h1>
        <p class="view-sub">Todo lo que registró cada persona, junto: marcaciones del <b>biométrico</b> y entradas y salidas de la <b>app</b>. La diferencia compara la entrada de la app contra la primera marcación del biométrico.</p>
      </div>
      <div class="acc">
        <button class="btn-sm" @click="router.push('/biometricos-marcaciones')"><i class="ti ti-list-details"></i> Marcaciones</button>
        <button class="btn-sm" @click="router.push('/biometricos-equipos')"><i class="ti ti-device-desktop-analytics"></i> Equipos</button>
        <button class="btn-sm" @click="exportar" :disabled="!filas.length"><i class="ti ti-file-spreadsheet"></i> Exportar Excel</button>
      </div>
    </div>

    <div class="sec filtros">
      <div class="chips">
        <button class="chip" @click="rango(0)">Hoy</button>
        <button class="chip" @click="rango(1)">Ayer y hoy</button>
        <button class="chip" @click="rango(6)">7 días</button>
        <button class="chip" @click="rango(14)">15 días</button>
        <button class="chip" @click="rango(30)">31 días</button>
      </div>
      <div class="barra">
        <label>Desde<input class="inp" type="date" v-model="desde" /></label>
        <label>Hasta<input class="inp" type="date" v-model="hasta" /></label>
        <label class="grow">Buscar<input class="inp" v-model="q" placeholder="Empleado o número" @keydown.enter="consultar" /></label>
        <button class="btn" @click="consultar" :disabled="cargando"><i class="ti" :class="cargando ? 'ti-loader-2 girar' : 'ti-search'"></i>{{ cargando ? 'Consultando…' : 'Consultar' }}</button>
      </div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>
    <p v-if="truncado" class="aviso warn"><i class="ti ti-alert-triangle"></i> Hay más de 20,000 filas; se muestran las primeras. Acota el rango.</p>

    <div v-if="resumen" class="kpis">
      <div class="kpi info"><span class="kpi-n">{{ kp.personas }}</span><span class="kpi-l">Personas con asistencia</span></div>
      <button class="kpi ok clic" :class="{ sel: origen === 'ambos' }" @click="filtrarOrigen('ambos')"><span class="kpi-n">{{ kp.ambos }}</span><span class="kpi-l">En biométrico y app</span></button>
      <button class="kpi info clic" :class="{ sel: origen === 'biometrico' }" @click="filtrarOrigen('biometrico')"><span class="kpi-n">{{ kp.biometrico }}</span><span class="kpi-l">Solo biométrico</span></button>
      <button class="kpi warn clic" :class="{ sel: origen === 'app' }" @click="filtrarOrigen('app')"><span class="kpi-n">{{ kp.app }}</span><span class="kpi-l">Solo app</span></button>
      <div class="kpi" :class="kp.con_diferencia ? 'bad' : 'mute'"><span class="kpi-n">{{ kp.con_diferencia }}</span><span class="kpi-l">Diferencia mayor a 15 min</span></div>
    </div>

    <div class="sec">
      <div v-if="cargando && !filas.length" class="skeleton-wrap"><div v-for="n in 5" :key="n" class="skeleton-row"></div></div>
      <div v-else-if="consultado && !filas.length && !error" class="vacio">
        <i class="ti ti-calendar-off"></i><b>Sin asistencia en ese rango</b><span>Prueba con otras fechas o quita el filtro de origen.</span>
      </div>
      <div v-else-if="filas.length" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Empleado</th><th>Fecha</th><th>Entrada</th><th>Salida</th>
              <th class="g">Biométrico</th><th class="g">App</th><th>Diferencia</th><th>Origen</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="f in filas" :key="f.id_empleado + '|' + f.fecha">
              <td>
                <div class="persona">
                  <span class="av">{{ iniciales(f.empleado) }}</span>
                  <div><div class="strong">{{ f.empleado || 'Sin nombre' }}</div><div class="sub">No. {{ f.numero }}<span v-if="f.ubicacion"> · {{ f.ubicacion }}</span></div></div>
                </div>
              </td>
              <td>{{ f.fecha }}</td>
              <td><b class="hora">{{ hm(f.entrada) }}</b></td>
              <td><b class="hora">{{ hm(f.salida) }}</b></td>
              <td class="g">
                <template v-if="f.bio_marcaciones">
                  <span class="hora">{{ hm(f.bio_primera) }}</span><span v-if="f.bio_marcaciones > 1" class="mut"> → {{ hm(f.bio_ultima) }}</span>
                  <div class="sub">{{ f.bio_marcaciones }} marcación(es)</div>
                </template>
                <span v-else class="mut">—</span>
              </td>
              <td class="g">
                <template v-if="f.app_entrada || f.app_salida">
                  <span class="hora">{{ hm(f.app_entrada) }}</span><span class="mut"> → {{ hm(f.app_salida) }}</span>
                </template>
                <span v-else class="mut">—</span>
              </td>
              <td><span class="pill" :class="grande(f.dif_entrada_min) ? 'off' : (f.dif_entrada_min === null ? 'mute' : 'ok')">{{ textoDif(f.dif_entrada_min) }}</span></td>
              <td><span class="pill" :class="claseOrigen[f.origen]">{{ etiquetaOrigen[f.origen] }}</span></td>
            </tr>
          </tbody>
        </table>
        <p class="nota">Entrada y salida combinan las dos fuentes: la más temprana y la más tardía. La salida del biométrico solo cuenta si hubo más de una marcación en el día.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ba-view { display: flex; flex-direction: column; gap: 14px; }
.view-header { display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap; justify-content: space-between; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); margin: 0; }
.view-sub { font-size: 12px; color: var(--tx2); margin: 4px 0 0; max-width: 680px; line-height: 1.5; } .view-sub b { color: var(--tx1); }
.acc { display: flex; gap: 8px; flex-wrap: wrap; }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.filtros { padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow: visible; }
.chips { display: flex; gap: 6px; flex-wrap: wrap; }
.chip { background: var(--bg2); border: 0.5px solid var(--bdr2); color: var(--tx1); border-radius: 20px; padding: 5px 13px; font-size: 12px; cursor: pointer; font-family: inherit; }
.chip:hover { background: var(--acc-dim); color: var(--acc); border-color: var(--acc); }
.barra { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.barra label { display: flex; flex-direction: column; font-size: 11px; color: var(--tx2); gap: 4px; } .grow { flex: 1; min-width: 200px; }
.inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 8px 10px; font-size: 13px; color: var(--tx0); outline: none; font-family: inherit; }
.inp:focus { border-color: var(--acc); }
.kpis { display: grid; grid-template-columns: repeat(5, minmax(0,1fr)); gap: 10px; }
.kpi { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; text-align: left; font-family: inherit; }
.kpi.clic { cursor: pointer; } .kpi.clic:hover { background: var(--bg2); } .kpi.sel { border-color: var(--acc); background: var(--acc-dim); }
.kpi-n { font-size: 22px; font-weight: 600; color: var(--tx0); } .kpi-l { font-size: 11px; color: var(--tx2); }
.kpi.ok .kpi-n { color: var(--grn); } .kpi.info .kpi-n { color: var(--acc); } .kpi.warn .kpi-n { color: var(--amb); } .kpi.bad .kpi-n { color: var(--red); } .kpi.mute .kpi-n { color: var(--tx2); }
.table-wrap { overflow: auto; max-height: 66vh; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { position: sticky; top: 0; background: var(--bg1); text-align: left; padding: 10px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); white-space: nowrap; }
td { padding: 9px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); vertical-align: middle; }
th.g, td.g { background: var(--bg2); }
tbody tr:hover td { background: var(--bg3); }
.persona { display: flex; align-items: center; gap: 10px; }
.av { width: 32px; height: 32px; border-radius: 50%; background: var(--acc-dim); color: var(--acc); display: grid; place-items: center; font-size: 11px; font-weight: 600; flex: none; }
.strong { color: var(--tx0); font-weight: 500; } .sub { font-size: 11px; color: var(--tx3); margin-top: 1px; }
.hora { color: var(--tx0); font-variant-numeric: tabular-nums; } .mut { color: var(--tx3); }
.pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 3px 10px; border-radius: 20px; white-space: nowrap; }
.pill.ok { background: var(--grn-dim); color: var(--grn); } .pill.warn { background: var(--amb-dim); color: var(--amb); }
.pill.off { background: var(--red-dim); color: var(--red); } .pill.mute { background: var(--bg3); color: var(--tx2); } .pill.info { background: var(--acc-dim); color: var(--acc); }
.nota { margin: 0; padding: 10px 14px; font-size: 11px; color: var(--tx3); border-top: 0.5px solid var(--bdr); }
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
@media (max-width: 900px) { .kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } }
</style>
