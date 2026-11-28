<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { lectorBiometricoService as svc } from '@/services/lectorBiometrico.service'

const router = useRouter()
const archivo = ref(null)
const arrastrando = ref(false)
const subiendo = ref(false)
const error = ref('')
const res = ref(null)
const tot = ref(null)
const lotes = ref([])

async function cargar() {
  try { const r = await svc.resumen(); tot.value = r.totales; lotes.value = r.lotes || [] } catch { /* sin migración */ }
}
function elegir(f) { if (f) { archivo.value = f; res.value = null; error.value = '' } }
function soltar(e) { arrastrando.value = false; elegir(e.dataTransfer.files?.[0]) }
async function importar() {
  if (!archivo.value) return
  subiendo.value = true; error.value = ''; res.value = null
  try { res.value = await svc.importar(archivo.value); archivo.value = null; cargar() }
  catch (e) { error.value = e?.response?.data?.message || e?.response?.data?.error || 'No se pudo importar el archivo' }
  finally { subiendo.value = false }
}
const fmt = n => Number(n || 0).toLocaleString('es-MX')
onMounted(cargar)
</script>

<template>
  <div class="lb-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Lector biométrico</h1>
        <p class="view-sub">Importa el CSV del lector. Solo se registran los empleados que ya tienen su <b>ID biométrico</b> asignado en su ficha; los demás números se ignoran.</p>
      </div>
      <div class="acc">
        <button class="btn-sm" @click="router.push('/biometricos-asistencia')"><i class="ti ti-fingerprint"></i> Asistencia unificada</button>
        <button class="btn-sm" @click="router.push('/biometricos-equipos')"><i class="ti ti-device-desktop-analytics"></i> Equipos biométricos</button>
        <button class="btn-sm" @click="router.push('/biometricos-marcaciones')"><i class="ti ti-list-details"></i> Marcaciones</button>
      </div>
    </div>

    <div v-if="tot" class="kpis">
      <div class="kpi info"><span class="kpi-n">{{ fmt(tot.marcaciones) }}</span><span class="kpi-l">Movimientos guardados</span></div>
      <div class="kpi"><span class="kpi-n">{{ fmt(tot.empleados) }}</span><span class="kpi-l">Empleados con marcaciones</span></div>
      <div class="kpi ok"><span class="kpi-n">{{ fmt(tot.con_id_asignado) }}</span><span class="kpi-l">Con ID biométrico asignado</span></div>
      <div class="kpi mute"><span class="kpi-n kpi-sm">{{ tot.desde || '—' }} <i class="ti ti-arrow-right"></i> {{ tot.hasta || '—' }}</span><span class="kpi-l">Periodo cubierto</span></div>
    </div>

    <div class="sec">
      <div class="drop" :class="{ on: arrastrando, lleno: archivo }" @dragover.prevent="arrastrando = true" @dragleave="arrastrando = false" @drop.prevent="soltar">
        <input id="lbf" type="file" accept=".csv,.txt" hidden @change="elegir($event.target.files[0])" />
        <div class="drop-ic"><i class="ti" :class="archivo ? 'ti-file-spreadsheet' : 'ti-cloud-upload'"></i></div>
        <label for="lbf" class="drop-txt">
          <b>{{ archivo ? archivo.name : 'Elige el archivo CSV del lector' }}</b>
          <span>{{ archivo ? 'Listo para importar' : 'o arrástralo y suéltalo aquí' }}</span>
        </label>
        <button class="btn" :disabled="!archivo || subiendo" @click="importar">
          <i class="ti" :class="subiendo ? 'ti-loader-2 girar' : 'ti-upload'"></i>{{ subiendo ? 'Importando…' : 'Importar' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>

    <div v-if="res" class="sec">
      <div class="sec-head"><h3><i class="ti ti-circle-check ok-ic"></i> Resultado de la importación</h3></div>
      <div class="sec-body">
        <p class="big">{{ fmt(res.empleados) }} empleado(s) · {{ fmt(res.registradas) }} movimientos registrados</p>
        <p class="muted-txt">Periodo {{ res.desde }} a {{ res.hasta }}<span v-if="res.repetidas"> · {{ fmt(res.repetidas) }} ya estaban registrados</span><span v-if="res.invalidas"> · {{ fmt(res.invalidas) }} filas inválidas</span></p>
        <p v-if="!res.empleados" class="aviso warn"><i class="ti ti-alert-triangle"></i> Ningún número del archivo está asignado a un empleado. Asigna el ID biométrico en la ficha de cada empleado y vuelve a importar.</p>
        <button class="btn-sm" @click="router.push('/registros')"><i class="ti ti-external-link"></i> Ver en Registros</button>
        <details v-if="res.sin_asignar" class="det">
          <summary>{{ fmt(res.sin_asignar) }} número(s) sin empleado asignado (ignorados, {{ fmt(res.sin_asignar_filas) }} marcaciones)</summary>
          <div class="table-wrap">
            <table><thead><tr><th>ID lector</th><th>Nombre en el lector</th><th>Marcaciones</th></tr></thead>
              <tbody><tr v-for="s in res.sin_asignar_lista" :key="s.id_biometrico"><td class="mono">{{ s.id_biometrico }}</td><td>{{ s.nombre }}</td><td>{{ s.marcaciones }}</td></tr></tbody></table>
          </div>
        </details>
      </div>
    </div>

    <div v-if="lotes.length" class="sec">
      <div class="sec-head"><h3><i class="ti ti-history"></i> Cargas anteriores</h3></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Archivo</th><th>Nuevos</th><th>Repetidos</th><th>Periodo</th><th>Cargado</th></tr></thead>
          <tbody>
            <tr v-for="l in lotes" :key="l.id">
              <td class="strong">{{ l.archivo }}</td><td><span class="pill ok">{{ l.nuevas }}</span></td><td><span class="pill mute">{{ l.duplicadas }}</span></td>
              <td>{{ l.desde }} a {{ l.hasta }}</td><td class="muted-txt">{{ l.created_at }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lb-view { display: flex; flex-direction: column; gap: 14px; max-width: 980px; }
.view-header { display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap; justify-content: space-between; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); margin: 0; }
.view-sub { font-size: 12px; color: var(--tx2); margin: 4px 0 0; max-width: 620px; line-height: 1.5; }
.view-sub b { color: var(--tx1); }
.acc { display: flex; gap: 8px; flex-wrap: wrap; }
.kpis { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; }
.kpi { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
.kpi-n { font-size: 22px; font-weight: 600; color: var(--tx0); } .kpi-sm { font-size: 14px; padding-top: 6px; display: flex; align-items: center; gap: 6px; }
.kpi-l { font-size: 11px; color: var(--tx2); }
.kpi.ok .kpi-n { color: var(--grn); } .kpi.info .kpi-n { color: var(--acc); } .kpi.mute .kpi-n { color: var(--tx1); }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.sec-head { padding: 12px 16px; border-bottom: 0.5px solid var(--bdr); }
.sec-head h3 { margin: 0; font-size: 14px; font-weight: 600; color: var(--tx0); display: flex; align-items: center; gap: 8px; }
.ok-ic { color: var(--grn); font-size: 18px; }
.sec-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.big { font-size: 17px; font-weight: 600; color: var(--tx0); margin: 0; }
.muted-txt { font-size: 12px; color: var(--tx3); margin: 0; }
.drop { display: flex; align-items: center; gap: 16px; padding: 22px; margin: 14px; border: 1.5px dashed var(--bdr2); border-radius: 12px; background: var(--bg2); transition: .15s; }
.drop.on { border-color: var(--acc); background: var(--acc-dim); }
.drop.lleno { border-style: solid; border-color: var(--acc); }
.drop-ic { width: 46px; height: 46px; border-radius: 12px; background: var(--acc-dim); color: var(--acc); display: grid; place-items: center; font-size: 24px; flex: none; }
.drop-txt { flex: 1; display: flex; flex-direction: column; gap: 2px; cursor: pointer; min-width: 0; }
.drop-txt b { color: var(--tx0); font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drop-txt span { color: var(--tx2); font-size: 12px; }
.btn { display: inline-flex; align-items: center; gap: 7px; background: var(--acc); color: #fff; border: 0; border-radius: 9px; padding: 10px 18px; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit; }
.btn:hover { background: var(--acc2); } .btn:disabled { opacity: .45; cursor: default; }
.btn-sm { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: var(--bg1); font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.btn-sm:hover { background: var(--bg3); color: var(--tx0); }
.girar { animation: girar 1s linear infinite; } @keyframes girar { to { transform: rotate(360deg); } }
.aviso { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0; }
.aviso.bad { background: var(--red-dim); color: var(--red); } .aviso.warn { background: var(--amb-dim); color: var(--amb); }
.det { width: 100%; margin-top: 6px; } .det summary { cursor: pointer; color: var(--tx2); font-size: 13px; padding: 4px 0; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { text-align: left; padding: 10px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); white-space: nowrap; }
td { padding: 10px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); }
tbody tr:hover { background: var(--bg2); }
.strong { color: var(--tx0); font-weight: 500; } .mono { font-family: ui-monospace, monospace; }
.pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 3px 9px; border-radius: 20px; }
.pill.ok { background: var(--grn-dim); color: var(--grn); } .pill.mute { background: var(--bg3); color: var(--tx2); }
@media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } .drop { flex-wrap: wrap; } }
</style>
