<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { biometricosService as svc } from '@/services/biometricos.service'
import { cargarLeaflet } from '@/composables/useLeaflet.js'

const router = useRouter()
const equipos = ref([])
const cargando = ref(false)
const error = ref('')
const modal = ref(false)
const guardando = ref(false)
const errModal = ref('')
const vacio = () => ({ id: null, nombre: '', mac: '', ip: '', modelo: '', serie: '', ubicacion: '', latitud: '', longitud: '', id_servicio: '', notas: '', activo: true })
const form = ref(vacio())

const gw = ref([])
const gwCargando = ref(false)
const gwError = ref('')
async function cargarGw() {
  gwCargando.value = true; gwError.value = ''
  try { gw.value = await svc.gwEquipos() }
  catch (e) { gwError.value = e?.response?.data?.message || 'No se pudo consultar el gateway' }
  finally { gwCargando.value = false }
}
async function cargar() {
  cargando.value = true; error.value = ''
  cargarGw()
  // Trae del gateway los equipos y sus nombres actuales (si el gateway no responde, se sigue con lo que hay)
  try { await svc.gwSyncEquipos() } catch { /* sin gateway */ }
  try { equipos.value = await svc.equipos() }
  catch (e) { error.value = e?.response?.data?.message || 'No se pudieron cargar los equipos' }
  finally { cargando.value = false }
}

// ── Servicios (para elegir el servicio del equipo y centrar el mapa) ──
const servicios = ref([])
async function cargarServicios() { try { servicios.value = await svc.serviciosEquipos() } catch { servicios.value = [] } }
const servicioSel = computed(() => servicios.value.find(s => String(s.id) === String(form.value.id_servicio)) || null)
const coordsValidas = (la, lo) => la !== '' && la !== null && lo !== '' && lo !== null && isFinite(Number(la)) && isFinite(Number(lo))
const tieneCoords = e => coordsValidas(e.latitud, e.longitud)
const soloMapa = e => 'latitud' in e   // false si aún no se corrió la migración

function nuevo() { form.value = vacio(); errModal.value = ''; modal.value = true; abrirMapaPick() }
function editar(e) {
  form.value = {
    id: e.id, nombre: e.nombre || '', mac: e.mac || '', ip: e.ip || '', modelo: e.modelo || '', serie: e.serie || '',
    ubicacion: e.ubicacion || '', latitud: e.latitud ?? '', longitud: e.longitud ?? '', id_servicio: e.id_servicio ?? '',
    notas: e.notas || '', activo: !!Number(e.activo),
  }
  errModal.value = ''; modal.value = true; abrirMapaPick()
}
function cerrarModal() { modal.value = false; destruirMapaPick() }
async function guardar() {
  if (!form.value.nombre.trim()) { errModal.value = 'Ponle un nombre al equipo'; return }
  guardando.value = true; errModal.value = ''
  try {
    if (form.value.id) await svc.actualizarEquipo(form.value.id, form.value)
    else await svc.crearEquipo(form.value)
    cerrarModal()
    await cargar()
  } catch (e) { errModal.value = e?.response?.data?.message || 'No se pudo guardar' }
  finally { guardando.value = false }
}

// ═══ Mapa del modal: pin ajustable (arrastrar, clic o escribir coordenadas) ═══
let L = null
let mapaPick = null
let pin = null
const mapaPickEl = ref(null)
const OSM = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const pinIcon = (cls = '') => L.divIcon({ className: 'bio-pin ' + cls, html: '<i class="ti ti-map-pin-filled"></i>', iconSize: [34, 34], iconAnchor: [17, 32] })

function guardarCoordsForm(lat, lon) {
  form.value.latitud = Number(lat.toFixed(7))
  form.value.longitud = Number(lon.toFixed(7))
}
function ponerPin(lat, lon, centrar = false) {
  if (!mapaPick) return
  if (!pin) {
    pin = L.marker([lat, lon], { draggable: true, icon: pinIcon('bio-pin-edit') }).addTo(mapaPick)
    const alMover = () => { const p = pin.getLatLng(); guardarCoordsForm(p.lat, p.lng) }
    pin.on('drag', alMover); pin.on('dragend', alMover)
  } else pin.setLatLng([lat, lon])
  guardarCoordsForm(lat, lon)
  if (centrar) mapaPick.setView([lat, lon], Math.max(mapaPick.getZoom(), 18))
}
async function abrirMapaPick() {
  await nextTick()
  try {
    L = L || await cargarLeaflet()
    destruirMapaPick()
    if (!mapaPickEl.value) return
    const tiene = coordsValidas(form.value.latitud, form.value.longitud)
    const sv = servicioSel.value && coordsValidas(servicioSel.value.latitud, servicioSel.value.longitud) ? servicioSel.value : null
    const centro = tiene ? [Number(form.value.latitud), Number(form.value.longitud)] : sv ? [Number(sv.latitud), Number(sv.longitud)] : [23.6345, -102.5528]
    mapaPick = L.map(mapaPickEl.value).setView(centro, tiene ? 18 : sv ? 16 : 5)
    const calles = L.tileLayer(OSM, { maxZoom: 19, attribution: '© OpenStreetMap' })
    const sat = L.tileLayer(SAT, { maxZoom: 19, attribution: 'Esri' })
    ;(tiene ? sat : calles).addTo(mapaPick)
    L.control.layers({ Calles: calles, Satélite: sat }).addTo(mapaPick)
    if (tiene) ponerPin(centro[0], centro[1])
    mapaPick.on('click', e => ponerPin(e.latlng.lat, e.latlng.lng))
    setTimeout(() => mapaPick && mapaPick.invalidateSize(), 150)
  } catch (e) { errModal.value = 'No se pudo cargar el mapa: ' + (e?.message || '') }
}
function destruirMapaPick() { if (mapaPick) { mapaPick.remove(); mapaPick = null; pin = null } }
// Si escriben las coordenadas a mano, el pin se mueve solo
function coordsEscritas() {
  if (!coordsValidas(form.value.latitud, form.value.longitud) || !mapaPick) return
  const la = Number(form.value.latitud), lo = Number(form.value.longitud)
  if (pin) pin.setLatLng([la, lo]); else ponerPin(la, lo)
  mapaPick.setView([la, lo], Math.max(mapaPick.getZoom(), 17))
}
function alElegirServicio() {
  const s = servicioSel.value
  if (!s) return
  if (!form.value.ubicacion) form.value.ubicacion = s.servicio
  // Sin coordenadas aún: el pin arranca en el servicio y de ahí se ajusta
  if (!coordsValidas(form.value.latitud, form.value.longitud) && coordsValidas(s.latitud, s.longitud)) {
    ponerPin(Number(s.latitud), Number(s.longitud), true)
  }
}
function miUbicacion() {
  if (!navigator.geolocation) { errModal.value = 'Este navegador no puede dar tu ubicación'; return }
  navigator.geolocation.getCurrentPosition(
    p => ponerPin(p.coords.latitude, p.coords.longitude, true),
    () => { errModal.value = 'No se pudo obtener tu ubicación (revisa el permiso del navegador)' },
    { enableHighAccuracy: true, timeout: 10000 }
  )
}

// ═══ Mapa general con todos los equipos ═══
const mostrarMapa = ref(true)
const mapaEl = ref(null)
let mapa = null
let capa = null
async function iniciarMapaGeneral() {
  try {
    L = L || await cargarLeaflet()
    await nextTick()
    if (!mapaEl.value) return
    mapa = L.map(mapaEl.value).setView([23.6345, -102.5528], 5)
    const calles = L.tileLayer(OSM, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa)
    const sat = L.tileLayer(SAT, { maxZoom: 19, attribution: 'Esri' })
    L.control.layers({ Calles: calles, Satélite: sat }).addTo(mapa)
    capa = L.layerGroup().addTo(mapa)
    pintarMapaGeneral(true)
  } catch (e) { /* sin mapa: la tabla sigue funcionando */ }
}
function pintarMapaGeneral(ajustar = false) {
  if (!mapa || !capa || !L) return
  capa.clearLayers()
  const pts = []
  equipos.value.filter(tieneCoords).forEach(e => {
    const ll = [Number(e.latitud), Number(e.longitud)]
    pts.push(ll)
    const [cls] = estado(e)
    L.marker(ll, { icon: pinIcon('bio-pin-' + cls) })
      .bindTooltip(`<b>${e.nombre}</b>${e.servicio ? '<br>' + e.servicio : ''}`)
      .on('click', () => editar(e))
      .addTo(capa)
  })
  if (ajustar && pts.length) mapa.fitBounds(pts, { padding: [50, 50], maxZoom: 16 })
}
watch(equipos, () => pintarMapaGeneral(true))
watch(mostrarMapa, async v => { if (v) { await nextTick(); mapa && mapa.invalidateSize() } })
const ubicados = computed(() => equipos.value.filter(tieneCoords).length)
onBeforeUnmount(() => { destruirMapaPick(); if (mapa) { mapa.remove(); mapa = null } })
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
onMounted(() => { cargar(); cargarServicios(); iniciarMapaGeneral() })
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
      <div class="gw-head">
        <b>Equipos del gateway (ISUP)</b>
        <button class="btn-sm" @click="router.push('/biometricos-pasar')"><i class="ti ti-users-group"></i> Ver y pasar personas</button>
      </div>
      <p v-if="gwError" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ gwError }}</p>
      <div v-else-if="gwCargando && !gw.length" class="gw-vacio">Consultando el gateway…</div>
      <div v-else class="table-wrap">
        <table>
          <thead><tr><th>Equipo</th><th>Modelo</th><th>Serie</th><th>Estado</th></tr></thead>
          <tbody>
            <tr v-for="g in gw" :key="g.id">
              <td class="strong">{{ g.nombre }}</td>
              <td>{{ g.modelo || '—' }}</td>
              <td class="mono">{{ g.serie || '—' }}</td>
              <td><span class="pill" :class="g.online ? 'ok' : 'off'">{{ g.online ? 'En línea' : 'Sin conexión' }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="sec">
      <div class="gw-head">
        <b><i class="ti ti-map-pin"></i> Mapa de equipos <span class="sub">({{ ubicados }} de {{ equipos.length }} ubicados)</span></b>
        <button class="btn-sm" @click="mostrarMapa = !mostrarMapa"><i class="ti" :class="mostrarMapa ? 'ti-eye-off' : 'ti-eye'"></i> {{ mostrarMapa ? 'Ocultar' : 'Mostrar' }}</button>
      </div>
      <div v-show="mostrarMapa" ref="mapaEl" class="mapa-gral"></div>
    </div>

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
              <td>
                <div>{{ e.servicio || e.ubicacion || '—' }}</div>
                <div v-if="tieneCoords(e)" class="sub mono"><i class="ti ti-map-pin"></i> {{ Number(e.latitud).toFixed(5) }}, {{ Number(e.longitud).toFixed(5) }}</div>
                <div v-else-if="soloMapa(e)" class="sub warn-t">Sin ubicar</div>
              </td>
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

    <div v-if="modal" class="overlay" @click.self="cerrarModal">
      <div class="modal">
        <div class="m-head">
          <h2><i class="ti ti-device-desktop-analytics"></i> {{ form.id ? 'Editar equipo' : 'Nuevo equipo' }}</h2>
          <button class="x" @click="cerrarModal"><i class="ti ti-x"></i></button>
        </div>
        <div class="m-body">
          <label>Nombre<input class="inp" v-model="form.nombre" placeholder="Ej. Entrada principal" /></label>
          <label>Servicio
            <select class="inp" v-model="form.id_servicio" @change="alElegirServicio">
              <option value="">— Sin servicio —</option>
              <option v-for="s in servicios" :key="s.id" :value="s.id">{{ s.servicio }} (#{{ s.id }})</option>
            </select>
          </label>
          <label>Ubicación<input class="inp" v-model="form.ubicacion" placeholder="Zona o dirección" /></label>
          <div class="fila">
            <label>Latitud<input class="inp mono" v-model="form.latitud" @change="coordsEscritas" placeholder="19.1738000" /></label>
            <label>Longitud<input class="inp mono" v-model="form.longitud" @change="coordsEscritas" placeholder="-96.1342000" /></label>
          </div>
          <div class="pick-bar">
            <span class="hint"><i class="ti ti-hand-click"></i> Haz clic en el mapa o arrastra el pin para ajustar el punto exacto. Usa “Satélite” para ver el edificio.</span>
            <button type="button" class="btn-sm" @click="miUbicacion"><i class="ti ti-current-location"></i> Mi ubicación</button>
          </div>
          <div ref="mapaPickEl" class="mapa-pick"></div>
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
          <button class="btn-sm" @click="cerrarModal">Cancelar</button>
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
.gw-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; border-bottom: 0.5px solid var(--bdr); color: var(--tx0); }
.gw-vacio { padding: 16px; color: var(--tx3); font-size: 13px; }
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
.modal { background: var(--bg1); border: 0.5px solid var(--bdr2); border-radius: 14px; width: min(640px, 100%); max-height: 92vh; display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(0,0,0,.4); }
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
.warn-t { color: var(--amb); }
.mapa-gral { height: 340px; width: 100%; z-index: 0; }
.mapa-pick { height: 300px; width: 100%; border-radius: 10px; overflow: hidden; border: 0.5px solid var(--bdr2); z-index: 0; }
.pick-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
@media (max-width: 800px) { .kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } .fila { flex-direction: column; } }
</style>
<style>
/* Pines de Leaflet (los crea Leaflet, por eso no es scoped) */
.bio-pin { background: none; border: 0; }
.bio-pin i { font-size: 34px; line-height: 34px; color: #6b7280; text-shadow: 0 2px 4px rgba(0,0,0,.45); }
.bio-pin-ok i { color: #22c55e; } .bio-pin-warn i { color: #f59e0b; } .bio-pin-off i { color: #ef4444; } .bio-pin-mute i { color: #6b7280; }
.bio-pin-edit i { color: #3b82f6; cursor: grab; }
</style>
