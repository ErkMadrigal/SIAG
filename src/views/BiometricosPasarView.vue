<script setup>
import { ref, computed, onMounted } from 'vue'
import { biometricosService as svc } from '@/services/biometricos.service'
import { lectorBiometricoService as lector } from '@/services/lectorBiometrico.service'

const equipos = ref([])
const personas = ref([])
const sel = ref('')
const destinos = ref([])
const marcados = ref([])
const q = ref('')
const cargandoEq = ref(false)
const cargandoPer = ref(false)
const enviando = ref(false)
const error = ref('')
const resultado = ref([])

const msg = e => e?.response?.data?.message || e?.message || 'Error'

async function cargarEquipos() {
  cargandoEq.value = true; error.value = ''
  try { equipos.value = await svc.gwEquipos() }
  catch (e) { error.value = msg(e) }
  finally { cargandoEq.value = false }
}
async function elegir(e) {
  sel.value = e.id; destinos.value = []; marcados.value = []; personas.value = []; resultado.value = []
  cargandoPer.value = true; error.value = ''
  try { personas.value = await svc.gwPersonas(e.id) }
  catch (er) { error.value = msg(er) }
  finally { cargandoPer.value = false }
}
const filtradas = computed(() => {
  const t = q.value.trim().toLowerCase()
  return !t ? personas.value : personas.value.filter(p => (p.name || '').toLowerCase().includes(t) || p.employeeNo.includes(t))
})
function todos(v) { marcados.value = v ? filtradas.value.map(p => p.employeeNo) : [] }
function nombreEq(id) { return equipos.value.find(e => e.id === id)?.nombre || id }

// "Todos los equipos" (solo los que están en línea y no son el de origen)
const posibles = computed(() => equipos.value.filter(e => e.id !== sel.value && e.online).map(e => e.id))
const todosDestinos = computed({
  get: () => posibles.value.length > 0 && posibles.value.every(id => destinos.value.includes(id)),
  set: v => { destinos.value = v ? [...posibles.value] : [] },
})

// Alta de persona nueva (empleado de SIAG + foto) en los equipos que elijas
const altaAbierta = ref(false)
const altaQ = ref('')
const altaRes = ref([])
const altaEmp = ref(null)
const altaFoto = ref(null)
const altaPrev = ref('')
const altaDest = ref([])
const altaEnv = ref(false)
const altaErr = ref('')
const altaSalida = ref([])
let tAlta = null
const altaPosibles = computed(() => equipos.value.filter(e => e.online).map(e => e.id))
const altaTodos = computed({
  get: () => altaPosibles.value.length > 0 && altaPosibles.value.every(id => altaDest.value.includes(id)),
  set: v => { altaDest.value = v ? [...altaPosibles.value] : [] },
})
function abrirAlta() {
  altaAbierta.value = true; altaQ.value = ''; altaRes.value = []; altaEmp.value = null; altaFoto.value = null
  altaPrev.value = ''; altaDest.value = []; altaErr.value = ''; altaSalida.value = []
}
function altaBuscar() {
  clearTimeout(tAlta)
  tAlta = setTimeout(async () => {
    try { altaRes.value = altaQ.value.trim().length >= 2 ? await lector.empleados(altaQ.value.trim()) : [] }
    catch (e) { altaErr.value = msg(e) }
  }, 300)
}
function altaElegirFoto(ev) {
  const f = ev.target.files?.[0]; if (!f) return
  altaFoto.value = f; altaPrev.value = URL.createObjectURL(f)
}
async function altaEnviar() {
  if (!altaEmp.value || !altaFoto.value || !altaDest.value.length) { altaErr.value = 'Elige empleado, foto y equipos'; return }
  altaEnv.value = true; altaErr.value = ''; altaSalida.value = []
  const fd = new FormData()
  fd.append('id_empleado', altaEmp.value.id)
  fd.append('foto', altaFoto.value)
  altaDest.value.forEach(d => fd.append('destinos[]', d))
  try {
    const r = await svc.gwAlta(fd)
    altaSalida.value = r.data || []
    altaSalida.value.unshift({ no: r.id_biometrico, nombre: 'ID del lector asignado', destino: '', resultado: 'guardado en la ficha' })
  } catch (e) { altaErr.value = msg(e) }
  finally { altaEnv.value = false }
}

// Ligar una persona del equipo con un empleado de SIAG (guarda su ID del lector biométrico)
const ligarP = ref(null)
const qEmp = ref('')
const empRes = ref([])
const ligando = ref(false)
const errLigar = ref('')
let tBusca = null
function abrirLigar(p) { ligarP.value = p; qEmp.value = p.name || ''; empRes.value = []; errLigar.value = ''; buscarEmp() }
function buscarEmp() {
  clearTimeout(tBusca)
  tBusca = setTimeout(async () => {
    try { empRes.value = qEmp.value.trim().length >= 2 ? await lector.empleados(qEmp.value.trim()) : [] }
    catch (e) { errLigar.value = msg(e) }
  }, 300)
}
async function ligar(emp) {
  ligando.value = true; errLigar.value = ''
  try {
    await lector.asignar(ligarP.value.employeeNo, emp.id)
    ligarP.value.id_empleado = emp.id
    ligarP.value = null
  } catch (e) { errLigar.value = msg(e) }
  finally { ligando.value = false }
}

async function pasar() {
  if (!marcados.value.length || !destinos.value.length) { error.value = 'Elige personas y equipos destino'; return }
  if (!confirm(`Pasar ${marcados.value.length} persona(s) de ${nombreEq(sel.value)} a ${destinos.value.length} equipo(s)?`)) return
  enviando.value = true; error.value = ''; resultado.value = []
  try { resultado.value = await svc.gwPasar({ origen: sel.value, empleados: marcados.value, destinos: destinos.value }) }
  catch (e) { error.value = msg(e) }
  finally { enviando.value = false }
}
onMounted(cargarEquipos)
</script>

<template>
  <div class="bp-view">
    <div class="view-header">
      <div>
        <h1 class="view-title">Personas en biométricos</h1>
        <p class="view-sub">Ve quién está registrado en cada equipo y pásalo (usuario + rostro) a los demás equipos.</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-sm" @click="cargarEquipos" :disabled="cargandoEq"><i class="ti ti-refresh" :class="{ girar: cargandoEq }"></i> Actualizar equipos</button>
        <button class="btn" style="margin-left:0" @click="abrirAlta"><i class="ti ti-user-plus"></i> Nueva persona</button>
      </div>
    </div>

    <p v-if="error" class="aviso bad"><i class="ti ti-alert-circle"></i> {{ error }}</p>

    <div class="grid">
      <div class="sec eqs">
        <div class="tit">Equipos</div>
        <div v-if="cargandoEq && !equipos.length" class="mute">Consultando…</div>
        <button v-for="e in equipos" :key="e.id" class="eq" :class="{ sel: sel === e.id }" @click="elegir(e)">
          <span class="n">{{ e.nombre }}</span>
          <span class="pill" :class="e.online ? 'ok' : 'off'">{{ e.online ? 'En línea' : 'Sin conexión' }}</span>
          <span class="sub">ID {{ e.id }} {{ e.modelo || '' }}</span>
        </button>
      </div>

      <div class="sec per">
        <template v-if="!sel"><div class="mute pad">Selecciona un equipo para ver sus personas.</div></template>
        <template v-else>
          <div class="barra">
            <b>{{ nombreEq(sel) }}</b> <span class="sub">{{ personas.length }} personas</span>
            <input class="inp" v-model="q" placeholder="Buscar nombre o ID" />
          </div>
          <div v-if="cargandoPer" class="mute pad">Cargando personas…</div>
          <div v-else class="table-wrap">
            <table>
              <thead><tr><th><input type="checkbox" @change="todos($event.target.checked)" /></th><th>ID</th><th>Nombre</th><th>Rostros</th><th>Empleado SIAG</th></tr></thead>
              <tbody>
                <tr v-for="p in filtradas" :key="p.employeeNo">
                  <td><input type="checkbox" :value="p.employeeNo" v-model="marcados" /></td>
                  <td class="mono">{{ p.employeeNo }}</td>
                  <td>{{ p.name }}</td>
                  <td>{{ p.rostros }}</td>
                  <td>
                    <span v-if="p.id_empleado" class="pill ok">Ligado</span>
                    <button v-else class="btn-sm" @click="abrirLigar(p)"><i class="ti ti-link"></i> Ligar a empleado</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pasar">
            <b>Pasar {{ marcados.length }} seleccionada(s) a:</b>
            <label class="chk"><input type="checkbox" v-model="todosDestinos" /> <b>Todos</b></label>
            <label v-for="e in equipos.filter(x => x.id !== sel)" :key="e.id" class="chk">
              <input type="checkbox" :value="e.id" v-model="destinos" :disabled="!e.online" /> {{ e.nombre }}
            </label>
            <button class="btn" @click="pasar" :disabled="enviando || !marcados.length || !destinos.length">
              <i class="ti ti-send"></i> {{ enviando ? 'Enviando…' : 'Pasar' }}
            </button>
          </div>
        </template>
      </div>
    </div>

    <div v-if="altaAbierta" class="overlay" @click.self="altaAbierta = false">
      <div class="modal">
        <div class="tit">Nueva persona en biométricos</div>
        <template v-if="!altaEmp">
          <input class="inp" v-model="altaQ" @input="altaBuscar" placeholder="Buscar empleado de SIAG por nombre, CURP o número" />
          <div v-for="e in altaRes" :key="e.id" class="emp">
            <span>{{ e.nombre }} <small class="sub">#{{ e.id }}{{ e.id_biometrico ? ' · ID ' + e.id_biometrico : '' }}</small></span>
            <button class="btn-sm" @click="altaEmp = e">Elegir</button>
          </div>
        </template>
        <template v-else>
          <div class="emp"><b>{{ altaEmp.nombre }}</b> <button class="btn-sm" @click="altaEmp = null">Cambiar</button></div>
          <div class="sub">ID del lector: {{ altaEmp.id_biometrico || String(altaEmp.id).padStart(6, '0') }}</div>
          <label class="sub">Foto del rostro (de frente, bien iluminada)
            <input type="file" accept="image/jpeg,image/png" @change="altaElegirFoto" />
          </label>
          <img v-if="altaPrev" :src="altaPrev" style="max-height:140px;border-radius:8px;align-self:flex-start" />
          <div><b>Enviar a:</b>
            <label class="chk"><input type="checkbox" v-model="altaTodos" /> <b>Todos</b></label>
            <label v-for="e in equipos" :key="e.id" class="chk"><input type="checkbox" :value="e.id" v-model="altaDest" :disabled="!e.online" /> {{ e.nombre }}</label>
          </div>
          <button class="btn" style="margin-left:0" :disabled="altaEnv || !altaFoto || !altaDest.length" @click="altaEnviar">
            <i class="ti ti-send"></i> {{ altaEnv ? 'Enviando…' : 'Dar de alta' }}
          </button>
        </template>
        <p v-if="altaErr" class="aviso bad">{{ altaErr }}</p>
        <div v-for="(r, i) in altaSalida" :key="i" class="res" :class="{ bad: r.error }">
          {{ r.no }} {{ r.nombre }}{{ r.destino ? ' → ' + nombreEq(r.destino) : '' }}: {{ r.error ? 'ERROR ' + r.error : r.resultado }}
        </div>
        <button class="btn-sm" @click="altaAbierta = false">Cerrar</button>
      </div>
    </div>

    <div v-if="ligarP" class="overlay" @click.self="ligarP = null">
      <div class="modal">
        <div class="tit">Ligar a {{ ligarP.name }} (ID {{ ligarP.employeeNo }}) con un empleado de SIAG</div>
        <input class="inp" v-model="qEmp" @input="buscarEmp" placeholder="Buscar empleado por nombre, CURP o número" />
        <div v-for="e in empRes" :key="e.id" class="emp">
          <span>{{ e.nombre }} <small class="sub">#{{ e.id }}{{ e.id_biometrico ? ' · ya tiene ID ' + e.id_biometrico : '' }}</small></span>
          <button class="btn-sm" :disabled="ligando" @click="ligar(e)">Ligar</button>
        </div>
        <p v-if="qEmp.trim().length >= 2 && !empRes.length" class="mute">Sin resultados.</p>
        <p v-if="errLigar" class="aviso bad">{{ errLigar }}</p>
        <button class="btn-sm" @click="ligarP = null">Cerrar</button>
      </div>
    </div>

    <div v-if="resultado.length" class="sec pad">
      <div class="tit">Resultado</div>
      <div v-for="(r, i) in resultado" :key="i" class="res" :class="{ bad: r.error }">
        {{ r.no }} {{ r.nombre }} → {{ r.destino ? nombreEq(r.destino) : '' }}: {{ r.error ? 'ERROR ' + r.error : r.resultado }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.bp-view { display: flex; flex-direction: column; gap: 14px; }
.view-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.view-title { font-size: 20px; font-weight: 600; color: var(--tx0); margin: 0; }
.view-sub { font-size: 12px; color: var(--tx2); margin: 4px 0 0; }
.grid { display: grid; grid-template-columns: 280px 1fr; gap: 14px; align-items: start; }
.sec { background: var(--bg1); border: 0.5px solid var(--bdr); border-radius: 12px; overflow: hidden; }
.pad { padding: 16px; }
.eqs { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.tit { font-size: 12px; color: var(--tx3); font-weight: 500; }
.eq { text-align: left; display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border: 0.5px solid var(--bdr2); border-radius: 10px; background: var(--bg2); color: var(--tx1); cursor: pointer; font-family: inherit; }
.eq.sel { border-color: var(--acc); background: var(--acc-dim); }
.eq .n { font-weight: 600; color: var(--tx0); font-size: 13px; }
.sub { font-size: 11px; color: var(--tx3); }
.mute { color: var(--tx3); font-size: 13px; }
.barra { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 0.5px solid var(--bdr); color: var(--tx0); }
.barra .inp { margin-left: auto; }
.inp { background: var(--bg2); border: 0.5px solid var(--bdr2); border-radius: 8px; padding: 7px 10px; font-size: 13px; color: var(--tx0); outline: none; font-family: inherit; }
.table-wrap { overflow: auto; max-height: 440px; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th { text-align: left; padding: 9px 14px; font-size: 11px; color: var(--tx3); font-weight: 500; border-bottom: 0.5px solid var(--bdr); position: sticky; top: 0; background: var(--bg1); }
td { padding: 8px 14px; color: var(--tx1); border-bottom: 0.5px solid var(--bdr); }
.mono { font-family: ui-monospace, monospace; font-size: 12px; }
.pill { display: inline-block; font-size: 11px; font-weight: 500; padding: 2px 9px; border-radius: 20px; width: fit-content; }
.pill.ok { background: var(--grn-dim); color: var(--grn); } .pill.off { background: var(--red-dim); color: var(--red); } .pill.mute { background: var(--bg3); color: var(--tx2); }
.pasar { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 12px 14px; border-top: 0.5px solid var(--bdr); color: var(--tx0); font-size: 13px; }
.chk { display: inline-flex; gap: 6px; align-items: center; color: var(--tx1); }
.btn { display: inline-flex; align-items: center; gap: 7px; background: var(--acc); color: #fff; border: 0; border-radius: 9px; padding: 9px 16px; font-weight: 600; font-size: 13px; cursor: pointer; font-family: inherit; margin-left: auto; }
.btn:disabled { opacity: .45; cursor: default; }
.btn-sm { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 8px; border: 0.5px solid var(--bdr2); background: var(--bg1); font-size: 12px; color: var(--tx1); cursor: pointer; font-family: inherit; }
.aviso { display: flex; gap: 8px; padding: 10px 14px; border-radius: 10px; font-size: 13px; margin: 0; }
.aviso.bad { background: var(--red-dim); color: var(--red); }
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; z-index: 200; padding: 16px; }
.modal { background: var(--bg1); border: 0.5px solid var(--bdr2); border-radius: 14px; width: min(520px, 100%); padding: 16px; display: flex; flex-direction: column; gap: 10px; max-height: 90vh; overflow: auto; }
.emp { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 6px 0; border-bottom: 0.5px solid var(--bdr); color: var(--tx1); font-size: 13px; }
.res { font-size: 12px; color: var(--grn); padding: 2px 0; } .res.bad { color: var(--red); }
.girar { animation: girar 1s linear infinite; } @keyframes girar { to { transform: rotate(360deg); } }
@media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
</style>
