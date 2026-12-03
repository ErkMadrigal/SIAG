<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { webhooksService as svc } from '@/services/webhooks.service'

const route = useRoute()
const tab = ref(route.query.tab === 'checadas' ? 'checadas' : 'empleados')   // empleados | checadas
const hoy = new Date().toISOString().slice(0, 10)
const desde = ref(hoy)
const hasta = ref(hoy)
const q = ref('')
const filtro = ref('')          // resultado (altas) o estado (checadas)
const filas = ref([])
const resumen = ref({})
const ultimoAviso = ref(null)
const configurado = ref(true)
const cargando = ref(false)
const error = ref('')
const detalle = ref(null)

async function consultar(silencioso = false) {
  if (!silencioso) cargando.value = true
  error.value = ''
  try {
    const p = { desde: desde.value, hasta: hasta.value, q: q.value }
    if (tab.value === 'empleados') {
      const r = await svc.empleados({ ...p, resultado: filtro.value || undefined })
      filas.value = r.data || []; resumen.value = r.resumen || {}; ultimoAviso.value = r.ultimo_aviso
    } else {
      const r = await svc.checadas({ ...p, estado: filtro.value || undefined })
      filas.value = r.data || []; resumen.value = r.resumen || {}; configurado.value = r.configurado !== false
    }
  } catch (e) {
    if (!silencioso) { filas.value = []; resumen.value = {} }
    error.value = e?.response?.data?.message || 'No se pudo consultar'
  } finally { cargando.value = false }
}
function cambiarTab(t) { tab.value = t; filtro.value = ''; filas.value = []; resumen.value = {}; consultar() }
function rango(dias) {
  const f = new Date(); hasta.value = f.toISOString().slice(0, 10)
  f.setDate(f.getDate() - dias); desde.value = f.toISOString().slice(0, 10)
  consultar()
}

const enVivo = ref(false)
let timer = null
watch(enVivo, v => {
  clearInterval(timer); timer = null
  if (v) { hasta.value = hoy; consultar(true); timer = setInterval(() => consultar(true), 20000) }
})
onUnmounted(() => clearInterval(timer))
onMounted(() => consultar())

const fmt = v => v ? String(v).replace('T', ' ').slice(0, 19) : '—'
const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
const foto = f => (f.fotos && !/default\.(png|jpg)$/i.test(f.fotos)) ? f.fotos : null
const resCls = r => ({ creado: 'ok', actualizado: 'info', error: 'bad' }[r] || 'mute')
const estCls = e => ({ enviada: 'ok', pendiente: 'info', reintento: 'warn', sin_sede: 'warn', rechazada: 'bad', omitida: 'mute', vencida: 'mute' }[e] || 'mute')
const estTxt = e => ({ enviada: 'Enviada', pendiente: 'Pendiente', reintento: 'Reintento', sin_sede: 'Sin sede', rechazada: 'Rechazada', omitida: 'Omitida', vencida: 'Vencida' }[e] || e)

const opciones = computed(() => tab.value === 'empleados'
  ? [['', 'Todos'], ['creado', 'Creados'], ['actualizado', 'Actualizados'], ['error', 'Con error']]
  : [['', 'Todos'], ['enviada', 'Enviadas'], ['pendiente', 'Pendientes'], ['sin_sede', 'Sin sede'], ['reintento', 'Reintento'], ['rechazada', 'Rechazadas']])

async function exportar() {
  const XLSX = await import('xlsx')
  const datos = tab.value === 'empleados'
    ? filas.value.map(f => ({ Recibido: fmt(f.created_at), Resultado: f.resultado, 'No. empleado': f.numero || '', Empleado: f.empleado || '', CURP: f.curp || '', 'ID externo': f.id_externo || '', Turno: f.turno || f.turno_enviado || '', Foto: f.trae_foto ? 'Sí' : 'No', Mensaje: f.mensaje || '', IP: f.ip }))
    : filas.value.map(f => ({ Fecha: f.fecha, Hora: f.hora, Tipo: f.tipo, 'No. empleado': f.numero || '', Empleado: f.empleado || '', Servicio: f.servicio || '', Origen: f.origen === 'bio' ? 'Biométrico' : 'App', Estado: estTxt(f.estado), Error: f.ultimo_error || '', Enviada: fmt(f.enviada_at) }))
  const ws = XLSX.utils.json_to_sheet(datos)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, tab.value === 'empleados' ? 'Altas' : 'Checadas')
  XLSX.writeFile(wb, `webhooks_${tab.value}_${desde.value}_${hasta.value}.xlsx`)
}
</script>

<template>
  <div class="wh-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Altas Grupo SS</h1>
        <p class="view-sub">Lo que entra de Grupo SS (altas y cambios de empleados) y lo que SIAG les manda (checadas).</p>
      </div>
      <div class="acc">
        <label class="vivo" :class="{ on: enVivo }"><input type="checkbox" v-model="enVivo" /><span class="punto"></span> En vivo</label>
        <button class="btn-sm" @click="exportar" :disabled="!filas.length"><i class="ti ti-file-spreadsheet"></i> Exportar Excel</button>
      </div>
    </div>

    <div class="tabs">
      <button :class="{ act: tab === 'empleados' }" @click="cambiarTab('empleados')"><i class="ti ti-user-plus"></i> Empleados que entran</button>
      <button :class="{ act: tab === 'checadas' }" @click="cambiarTab('checadas')"><i class="ti ti-send"></i> Checadas enviadas</button>
    </div>

    <div class="sec filtros">
      <div class="chips">
        <button class="chip" @click="rango(0)">Hoy</button>
        <button class="chip" @click="rango(1)">Ayer y hoy</button>
        <button class="chip" @click="rango(6)">7 días</button>
        <button class="chip" @click="rango(29)">30 días</button>
        <span class="sep"></span>
        <button v-for="o in opciones" :key="o[0]" class="chip" :class="{ on: filtro === o[0] }" @click="filtro = o[0]; consultar()">{{ o[1] }}</button>
      </div>
      <div class="barra">
        <label>Desde<input class="inp" type="date" v-model="desde" /></label>
        <label>Hasta<input class="inp" type="date" v-model="hasta" /></label>
        <label class="grow">Buscar<input class="inp" v-model="q" placeholder="Nombre, CURP, número, servicio o error" @keydown.enter="consultar()" /></label>
        <button class="btn" @click="consultar()" :disabled="cargando"><i class="ti" :class="cargando ? 'ti-loader-2 girar' : 'ti-search'"></i>{{ cargando ? 'Consultando…' : 'Consultar' }}</button>
      </div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>
    <p v-if="tab === 'checadas' && !configurado" class="aviso warn"><i class="ti ti-alert-triangle"></i> El envío a Grupo SS está apagado: faltan GSS_API_URL, GSS_CHECADAS_KEY o GSS_CHECADAS_DESDE en el .env.</p>

    <!-- KPIs -->
    <div v-if="tab === 'empleados'" class="kpis">
      <div class="kpi ok"><span class="kpi-n">{{ resumen.creado || 0 }}</span><span class="kpi-l">Empleados nuevos</span></div>
      <div class="kpi info"><span class="kpi-n">{{ resumen.actualizado || 0 }}</span><span class="kpi-l">Actualizados</span></div>
      <div class="kpi" :class="resumen.error ? 'bad' : ''"><span class="kpi-n">{{ resumen.error || 0 }}</span><span class="kpi-l">Con error</span></div>
      <div class="kpi"><span class="kpi-t">{{ fmt(ultimoAviso) }}</span><span class="kpi-l">Último aviso recibido</span></div>
    </div>
    <div v-else class="kpis">
      <div class="kpi ok"><span class="kpi-n">{{ resumen.enviada || 0 }}</span><span class="kpi-l">Enviadas</span></div>
      <div class="kpi info"><span class="kpi-n">{{ (resumen.pendiente || 0) + (resumen.reintento || 0) }}</span><span class="kpi-l">Pendientes / reintento</span></div>
      <div class="kpi" :class="resumen.sin_sede ? 'warn' : ''"><span class="kpi-n">{{ resumen.sin_sede || 0 }}</span><span class="kpi-l">Sin sede</span></div>
      <div class="kpi" :class="resumen.rechazada ? 'bad' : ''"><span class="kpi-n">{{ resumen.rechazada || 0 }}</span><span class="kpi-l">Rechazadas</span></div>
    </div>

    <div class="sec">
      <div v-if="cargando && !filas.length" class="skeleton-wrap"><div v-for="n in 5" :key="n" class="skeleton-row"></div></div>
      <div v-else-if="!filas.length && !error" class="vacio">
        <i class="ti ti-webhook"></i>
        <b>Sin movimientos en ese rango</b>
        <span>Prueba con otras fechas o quita el filtro.</span>
      </div>

      <!-- Altas -->
      <div v-else-if="tab === 'empleados'" class="table-wrap">
        <table>
          <thead><tr><th>Empleado</th><th>Recibido</th><th>Resultado</th><th>Turno</th><th>Foto</th><th>Rostro</th><th>Mensaje</th><th></th></tr></thead>
          <tbody>
            <tr v-for="f in filas" :key="f.id" :class="{ err: f.resultado === 'error' }">
              <td>
                <div class="persona">
                  <img v-if="foto(f)" :src="foto(f)" class="av img" alt="" />
                  <span v-else class="av">{{ iniciales(f.empleado || f.curp) }}</span>
                  <div>
                    <div class="strong">{{ f.empleado || '(sin crear)' }}</div>
                    <div class="sub">{{ f.numero ? 'No. ' + f.numero + ' · ' : '' }}{{ f.curp || '—' }}</div>
                  </div>
                </div>
              </td>
              <td class="nw">{{ fmt(f.created_at) }}</td>
              <td><span class="pill" :class="resCls(f.resultado)">{{ f.resultado }}</span></td>
              <td>{{ f.turno || f.turno_enviado || '—' }}</td>
              <td><i class="ti" :class="f.trae_foto ? 'ti-photo-check ok-i' : 'ti-photo-off mute-i'"></i></td>
              <td><span class="pill" :class="f.rostro_enrolado ? 'ok' : 'mute'">{{ f.rostro_enrolado ? 'Enrolado' + ({ app: ' · App', biometrico: ' · Biométrico', ambos: ' · App y biométrico' }[f.rostro_origen] || '') : 'Sin enrolar' }}</span></td>
              <td class="msg">{{ f.mensaje || '' }}</td>
              <td><button class="btn-sm" @click="detalle = f"><i class="ti ti-code"></i> JSON</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Checadas -->
      <div v-else class="table-wrap">
        <table>
          <thead><tr><th>Empleado</th><th>Fecha</th><th>Hora</th><th>Tipo</th><th>Origen</th><th>Servicio</th><th>Estado</th><th>Enviada</th><th>Detalle</th></tr></thead>
          <tbody>
            <tr v-for="f in filas" :key="f.id" :class="{ err: f.estado === 'rechazada' }">
              <td>
                <div class="persona">
                  <span class="av">{{ iniciales(f.empleado) }}</span>
                  <div><div class="strong">{{ f.empleado || 'Sin empleado' }}</div><div class="sub">{{ f.numero ? 'No. ' + f.numero : '' }}</div></div>
                </div>
              </td>
              <td class="nw">{{ f.fecha }}</td>
              <td><b class="hora">{{ String(f.hora).slice(0, 8) }}</b></td>
              <td><span class="pill" :class="f.tipo === 'ENTRADA' ? 'ok' : 'info'">{{ f.tipo }}</span></td>
              <td>{{ f.origen === 'bio' ? 'Biométrico' : 'App' }}</td>
              <td>{{ f.servicio || '—' }}<span v-if="f.servicio && !f.gss_site_id" class="sub"> · sin sede GSS</span></td>
              <td><span class="pill" :class="estCls(f.estado)">{{ estTxt(f.estado) }}</span></td>
              <td class="nw">{{ fmt(f.enviada_at) }}</td>
              <td class="msg">{{ f.ultimo_error || '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Detalle JSON -->
    <div v-if="detalle" class="modal" @click.self="detalle = null">
      <div class="modal-box">
        <div class="modal-hdr"><b>Aviso recibido · {{ fmt(detalle.created_at) }}</b><button class="btn-sm" @click="detalle = null"><i class="ti ti-x"></i></button></div>
        <pre>{{ detalle.payload }}</pre>
        <p class="sub">IP {{ detalle.ip }} · evento {{ detalle.evento || '—' }} · id externo {{ detalle.id_externo || '—' }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wh-view { display: flex; flex-direction: column; gap: 14px; }
.view-header { display: flex; align-items: flex-start; gap: 14px; flex-wrap: wrap; justify-content: space-between; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); margin: 0; }
.view-sub { font-size: 12px; color: var(--tx2); margin: 4px 0 0; max-width: 640px; line-height: 1.5; }
.acc { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.vivo { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; color: var(--tx2); cursor: pointer; padding: 6px 12px; border-radius: 20px; border: 0.5px solid var(--bdr2); background: var(--bg1); }
.vivo input { display: none; } .vivo.on { color: var(--grn); border-color: var(--grn); background: var(--grn-dim); }
.punto { width: 8px; height: 8px; border-radius: 50%; background: var(--tx3); } .vivo.on .punto { background: var(--grn); animation: pulse 1.2s ease-in-out infinite; }
.tabs { display: flex; gap: 6px; }
.tabs button { display: inline-flex; align-items: center; gap: 7px; padding: 9px 16px; border-radius: 10px; border: 0.5px solid var(--bdr2); background: var(--bg1); color: var(--tx2); font-size: 13px; cursor: pointer; font-family: inherit; }
.tabs button:hover { color: var(--tx0); background: var(--bg3); }
.tabs button.act { background: var(--acc-dim); color: var(--acc); border-color: var(--acc); font-weight: 600; }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.filtros { padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow: visible; }
.chips { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; } .sep { width: 1px; height: 18px; background: var(--bdr2); margin: 0 4px; }
.chip { background: var(--bg2); border: 0.5px solid var(--bdr2); color: var(--tx1); border-radius: 20px; padding: 5px 13px; font-size: 12px; cursor: pointer; font-family: inherit; }
.chip:hover, .chip.on { background: var(--acc-dim); color: var(--acc); border-color: var(--acc); }
.barra { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
.barra label { display: flex; flex-direction: column; font-size: 11px; color: var(--tx2); gap: 4px; } .grow { flex: 1; min-width: 220px; }
.inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 8px 10px; font-size: 13px; color: var(--tx0); outline: none; font-family: inherit; }
.inp:focus { border-color: var(--acc); }
.kpis { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; }
.kpi { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 2px; }
.kpi-n { font-size: 22px; font-weight: 600; color: var(--tx0); } .kpi-t { font-size: 14px; font-weight: 600; color: var(--tx0); padding: 5px 0; } .kpi-l { font-size: 11px; color: var(--tx2); }
.kpi.info .kpi-n { color: var(--acc); } .kpi.ok .kpi-n { color: var(--grn); } .kpi.warn .kpi-n { color: var(--amb); } .kpi.bad .kpi-n { color: var(--red); }
.table-wrap { overflow: auto; max-height: 62vh; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { position: sticky; top: 0; background: var(--bg1); text-align: left; padding: 10px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); white-space: nowrap; }
td { padding: 9px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); vertical-align: middle; }
tbody tr:hover { background: var(--bg2); } tr.err td:first-child { box-shadow: inset 3px 0 0 var(--red); }
.nw { white-space: nowrap; } .msg { max-width: 280px; font-size: 12px; color: var(--tx2); }
.persona { display: flex; align-items: center; gap: 10px; }
.av { width: 34px; height: 34px; border-radius: 50%; background: var(--acc-dim); color: var(--acc); display: grid; place-items: center; font-size: 11px; font-weight: 600; flex: none; }
.av.img { object-fit: cover; background: var(--bg3); }
.strong { color: var(--tx0); font-weight: 500; } .sub { font-size: 11px; color: var(--tx3); margin-top: 1px; }
.hora { color: var(--tx0); font-variant-numeric: tabular-nums; }
.pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 3px 10px; border-radius: 20px; white-space: nowrap; }
.pill.ok { background: var(--grn-dim); color: var(--grn); } .pill.info { background: var(--acc-dim); color: var(--acc); }
.pill.warn { background: var(--amb-dim); color: var(--amb); } .pill.bad { background: var(--red-dim); color: var(--red); } .pill.mute { background: var(--bg3); color: var(--tx2); }
.ok-i { color: var(--grn); font-size: 17px; } .mute-i { color: var(--tx3); font-size: 17px; }
.btn { display: inline-flex; align-items: center; gap: 7px; background: var(--acc); color: #fff; border: 0; border-radius: 9px; padding: 9px 16px; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit; }
.btn:hover { background: var(--acc2); } .btn:disabled { opacity: .45; cursor: default; }
.btn-sm { display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: var(--bg1); font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.btn-sm:hover { background: var(--bg3); color: var(--tx0); } .btn-sm:disabled { opacity: .45; cursor: default; }
.girar { animation: girar 1s linear infinite; } @keyframes girar { to { transform: rotate(360deg); } }
.aviso { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0; }
.aviso.bad { background: var(--red-dim); color: var(--red); } .aviso.warn { background: var(--amb-dim); color: var(--amb); }
.vacio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 46px 20px; color: var(--tx3); text-align: center; }
.vacio i { font-size: 34px; } .vacio b { color: var(--tx1); font-size: 14px; } .vacio span { font-size: 12px; }
.skeleton-wrap { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
.skeleton-row { height: 38px; background: var(--bg2); border-radius: 8px; animation: pulse 1.5s ease-in-out infinite; }
.modal { position: fixed; inset: 0; background: rgba(0,0,0,.55); display: grid; place-items: center; z-index: 80; padding: 16px; }
.modal-box { background: var(--bg1); border: 0.5px solid var(--bdr2); border-radius: 14px; width: min(640px, 100%); max-height: 80vh; overflow: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.modal-hdr { display: flex; justify-content: space-between; align-items: center; color: var(--tx0); }
pre { background: var(--bg2); border: 0.5px solid var(--bdr); border-radius: 10px; padding: 12px; font-size: 12px; color: var(--tx1); white-space: pre-wrap; word-break: break-all; margin: 0; }
@media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } }
</style>
