<template>
  <div class="qc-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Quién ya checó</h1>
        <p class="view-sub">Empleados con registros en una ubicación, por día</p>
      </div>
    </div>

    <div class="sec">
      <div class="toolbar">
        <div class="ubicacion-wrap">
          <div class="ubicacion-search">
            <i class="ti ti-map-pin" aria-hidden="true"></i>
            <input v-model="ubQuery" placeholder="Buscar ubicación…" autocomplete="off"
                   @input="onUb" @focus="showList = true" />
            <button v-if="ubQuery" class="clear-btn" @click="limpiarUb"><i class="ti ti-x"></i></button>
          </div>
          <div v-if="showList && ubResultados.length" class="ubicacion-list">
            <div v-for="s in ubResultados" :key="s.id" class="ubicacion-item" @mousedown.prevent="elegirUb(s)">
              <i class="ti ti-map-pin"></i> {{ s.text || s.valor || s.nombre }}
            </div>
          </div>
        </div>

        <div class="fecha-wrap">
          <button class="btn-sm" @click="moverDia(-1)" title="Día anterior"><i class="ti ti-chevron-left"></i></button>
          <input type="date" class="date-inp" v-model="fecha" @change="cargar" />
          <button class="btn-sm" @click="moverDia(1)" title="Día siguiente"><i class="ti ti-chevron-right"></i></button>
          <button class="btn-sm" @click="hoy">Hoy</button>
        </div>

        <input v-model="filtro" class="filtro-inp" placeholder="Filtrar por nombre o número…" />
        <button class="btn-sm" :disabled="!ubId" @click="cargar"><i class="ti ti-refresh"></i></button>
      </div>

      <div v-if="!ubId" class="empty-row">
        <i class="ti ti-map-pin-search" style="font-size:26px;display:block;margin-bottom:8px;opacity:.4"></i>
        Elige una ubicación para ver quién checó
      </div>

      <template v-else>
        <div class="resumen" v-if="res">
          <div class="chip"><b>{{ res.total }}</b> checaron</div>
          <div class="chip ok"><b>{{ res.dentro }}</b> dentro</div>
          <div class="chip no"><b>{{ res.fuera }}</b> ya salieron</div>
          <div class="chip ub" v-if="res.ubicacion"><i class="ti ti-map-pin"></i> {{ res.ubicacion }}</div>
        </div>

        <div v-if="loading" class="skeleton-wrap"><div class="skeleton-row" v-for="i in 5" :key="i"></div></div>
        <div v-else class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width:90px">No.</th>
                <th>Empleado</th>
                <th style="width:110px">Entrada</th>
                <th style="width:110px">Salida</th>
                <th style="width:110px">Registros</th>
                <th style="width:130px">Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in filas" :key="r.id" @click="router.push(`/empleados/${r.id}`)">
                <td class="mono">{{ r.numero }}</td>
                <td><div class="emp-cell">
                  <img v-if="r.fotos" :src="r.fotos" class="av-img" />
                  <div v-else class="av">{{ ini(r.nombre) }}</div>
                  <span class="emp-name">{{ r.nombre }}</span>
                </div></td>
                <td class="mono">{{ r.primera_entrada || '—' }}</td>
                <td class="mono">{{ r.ultima_salida || '—' }}</td>
                <td>{{ r.registros }}</td>
                <td><span class="pill" :class="r.dentro ? 'dentro' : 'fuera'">{{ r.dentro ? 'Dentro' : 'Ya salió' }}</span></td>
              </tr>
              <tr v-if="!filas.length">
                <td colspan="6" class="empty-row">Nadie ha checado en esta ubicación ese día</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '@/stores/ui.js'
import api from '@/services/api.js'
import { quienChecoService } from '@/services/quienChecoService.js'

const router = useRouter()
const ui = useUiStore()

const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const fecha = ref(fmt(new Date()))
const ubQuery = ref('')
const ubId = ref(0)
const ubResultados = ref([])
const showList = ref(false)
const res = ref(null)
const loading = ref(false)
const filtro = ref('')

let t = null
function onUb() {
  ubId.value = 0; res.value = null
  clearTimeout(t)
  if (ubQuery.value.trim().length < 2) { ubResultados.value = []; return }
  t = setTimeout(async () => {
    try {
      const { data } = await api.get('/catalogos/servicios/select', { params: { query: ubQuery.value, limit: 10 } })
      ubResultados.value = data.data || []; showList.value = true
    } catch { ubResultados.value = [] }
  }, 300)
}
function elegirUb(s) {
  ubId.value = s.id; ubQuery.value = s.text || s.valor || s.nombre
  showList.value = false; cargar()
}
function limpiarUb() { ubQuery.value = ''; ubId.value = 0; ubResultados.value = []; res.value = null }

async function cargar() {
  if (!ubId.value) return
  loading.value = true
  try { res.value = await quienChecoService.lista(ubId.value, fecha.value) }
  catch { res.value = { total: 0, dentro: 0, fuera: 0, data: [] } }
  finally { loading.value = false }
}
function moverDia(n) { const d = new Date(fecha.value + 'T12:00:00'); d.setDate(d.getDate() + n); fecha.value = fmt(d); cargar() }
function hoy() { fecha.value = fmt(new Date()); cargar() }

const filas = computed(() => {
  const q = filtro.value.toLowerCase().trim()
  const rows = res.value?.data || []
  return q ? rows.filter(r => `${r.nombre} ${r.numero}`.toLowerCase().includes(q)) : rows
})
const ini = (n) => (n || '??').split(' ').slice(0, 2).map(x => x[0]).join('').toUpperCase()

onMounted(() => ui.setBreadcrumbs([{ label: 'Home', to: '/' }, { label: 'Quién ya checó', to: '/quien-checo' }]))
document.addEventListener('click', (e) => { if (!e.target.closest('.ubicacion-wrap')) showList.value = false })
</script>

<style scoped>
.qc-view { display: flex; flex-direction: column; gap: 14px; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); }
.view-sub { font-size: 12px; color: var(--tx2); margin-top: 3px; }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: visible; }
.toolbar { padding: 10px 14px; border-bottom: 0.5px solid var(--bdr); display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.btn-sm { display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: transparent; font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.btn-sm:hover:not(:disabled) { background: var(--bg3); color: var(--tx0); }
.btn-sm:disabled { opacity: .4; cursor: not-allowed; }
.ubicacion-wrap { position: relative; flex: 1; min-width: 220px; max-width: 360px; }
.ubicacion-search { display: flex; align-items: center; gap: 6px; background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 0 8px; height: 32px; }
.ubicacion-search:focus-within { border-color: var(--acc); }
.ubicacion-search i { font-size: 14px; color: var(--tx2); }
.ubicacion-search input { background: transparent; border: none; outline: none; font-size: 12px; color: var(--tx0); width: 100%; font-family: inherit; }
.clear-btn { background: none; border: none; cursor: pointer; color: var(--tx2); display: flex; }
.ubicacion-list { position: absolute; top: calc(100% + 4px); left: 0; right: 0; background: var(--bg1); border: 0.5px solid var(--bdr2); border-radius: 8px; max-height: 220px; overflow-y: auto; z-index: 200; }
.ubicacion-item { display: flex; align-items: center; gap: 8px; padding: 8px 12px; font-size: 12px; color: var(--tx1); cursor: pointer; }
.ubicacion-item:hover { background: var(--bg2); color: var(--tx0); }
.fecha-wrap { display: flex; align-items: center; gap: 4px; }
.date-inp, .filtro-inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 6px 10px; font-size: 12px; color: var(--tx0); font-family: inherit; outline: none; height: 32px; }
.filtro-inp { min-width: 200px; }
.resumen { display: flex; gap: 8px; flex-wrap: wrap; padding: 12px 14px 0; }
.chip { background: var(--bg2); border: 0.5px solid var(--bdr); border-radius: 20px; padding: 5px 12px; font-size: 12px; color: var(--tx1); display: flex; align-items: center; gap: 5px; }
.chip b { color: var(--tx0); }
.chip.ok b { color: var(--grn); } .chip.no b { color: var(--tx2); }
.chip.ub { color: var(--acc); }
.table-wrap { overflow-x: auto; padding-top: 8px; }
table { width: 100%; border-collapse: collapse; }
th { padding: 8px 14px; text-align: left; font-size: 10px; font-weight: 500; color: var(--tx2); text-transform: uppercase; letter-spacing: .7px; border-bottom: 0.5px solid var(--bdr); }
td { padding: 10px 14px; color: var(--tx0); font-size: 12.5px; border-bottom: 0.5px solid var(--bdr); }
tbody tr { cursor: pointer; } tbody tr:hover td { background: var(--bg2); }
.mono { font-family: monospace; font-size: 11.5px; color: var(--tx1); }
.emp-cell { display: flex; align-items: center; gap: 8px; }
.av, .av-img { width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0; }
.av { display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 600; background: var(--acc-dim); color: var(--acc); }
.av-img { object-fit: cover; }
.emp-name { font-weight: 500; }
.pill { padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: 500; }
.pill.dentro { background: var(--grn-dim); color: var(--grn); }
.pill.fuera { background: var(--bg3); color: var(--tx2); }
.empty-row { text-align: center; color: var(--tx2); padding: 40px; font-size: 13px; }
.skeleton-wrap { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.skeleton-row { height: 40px; background: var(--bg2); border-radius: 8px; animation: pulse 1.5s ease-in-out infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .4; } }
</style>
