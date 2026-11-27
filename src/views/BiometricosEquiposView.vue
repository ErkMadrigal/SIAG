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

// En línea = tuvo un evento en los últimos 15 minutos. Los equipos solo avisan cuando alguien marca,
// así que "sin actividad" no significa que esté apagado.
function estado(e) {
  if (!Number(e.activo)) return ['inactivo', 'Inactivo']
  if (!e.ultimo_evento_at) return ['nunca', 'Sin eventos']
  const min = (Date.now() - new Date(String(e.ultimo_evento_at).replace(' ', 'T')).getTime()) / 60000
  return min <= 15 ? ['ok', 'Activo'] : ['idle', 'Sin actividad reciente']
}
const fmtFecha = v => v ? String(v).slice(0, 16).replace('T', ' ') : '—'
const total = computed(() => ({
  equipos: equipos.value.length,
  activos: equipos.value.filter(e => Number(e.activo)).length,
  hoy: equipos.value.reduce((s, e) => s + Number(e.marcaciones_hoy || 0), 0),
}))
onMounted(cargar)
</script>

<template>
  <div class="be">
    <div class="top">
      <div>
        <h1>Equipos biométricos</h1>
        <p class="sub">Los equipos Hikvision se registran solos al recibir su primera marcación. Aquí puedes ponerles nombre, ubicación y darlos de alta a mano.</p>
      </div>
      <div class="acc">
        <button class="b sec" @click="cargar" :disabled="cargando">Actualizar</button>
        <button class="b" @click="nuevo">+ Nuevo equipo</button>
      </div>
    </div>

    <div class="kpis">
      <div class="k"><b>{{ total.equipos }}</b><span>Equipos</span></div>
      <div class="k"><b>{{ total.activos }}</b><span>Activos</span></div>
      <div class="k"><b>{{ total.hoy }}</b><span>Marcaciones hoy</span></div>
    </div>

    <p v-if="error" class="err">{{ error }}</p>
    <p v-if="!cargando && !equipos.length && !error" class="mut">Aún no hay equipos. Aparecerán cuando llegue la primera marcación, o agrégalos con “Nuevo equipo”.</p>

    <div v-if="equipos.length" class="wrap">
      <table>
        <thead>
          <tr><th>Equipo</th><th>Ubicación</th><th>MAC</th><th>IP</th><th>Modelo / serie</th><th>Estado</th><th>Último evento</th><th>Hoy</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="e in equipos" :key="e.id">
            <td><b>{{ e.nombre }}</b><span v-if="Number(e.auto_registrado)" class="tag">auto</span></td>
            <td>{{ e.ubicacion || '—' }}</td>
            <td class="mono">{{ e.mac || '—' }}</td>
            <td class="mono">{{ e.ip || '—' }}</td>
            <td>{{ [e.modelo, e.serie].filter(Boolean).join(' · ') || '—' }}</td>
            <td><span class="est" :class="estado(e)[0]">{{ estado(e)[1] }}</span></td>
            <td>{{ fmtFecha(e.ultimo_evento_at) }}</td>
            <td>{{ e.marcaciones_hoy }} <small class="mut">({{ e.personas_hoy }} pers.)</small></td>
            <td class="ac">
              <button class="lnk" @click="verMarcaciones(e)">Ver marcaciones</button>
              <button class="lnk" @click="editar(e)">Editar</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="modal" class="modal-overlay" @click.self="modal = false">
      <div class="modal">
        <h2>{{ form.id ? 'Editar equipo' : 'Nuevo equipo' }}</h2>
        <label>Nombre<input v-model="form.nombre" placeholder="Ej. Entrada principal" /></label>
        <label>Ubicación<input v-model="form.ubicacion" placeholder="Servicio, zona o dirección" /></label>
        <div class="fila">
          <label>MAC<input v-model="form.mac" placeholder="a4:d5:c2:39:f5:bb" /></label>
          <label>IP<input v-model="form.ip" placeholder="192.168.2.196" /></label>
        </div>
        <div class="fila">
          <label>Modelo<input v-model="form.modelo" /></label>
          <label>No. de serie<input v-model="form.serie" /></label>
        </div>
        <label>Notas<input v-model="form.notas" /></label>
        <label class="chk"><input type="checkbox" v-model="form.activo" /> Equipo activo</label>
        <p class="hint">La MAC es lo que liga las marcaciones a este equipo. Sale en cada evento (campo <code>macAddress</code>).</p>
        <p v-if="errModal" class="err">{{ errModal }}</p>
        <div class="pie">
          <button class="b sec" @click="modal = false">Cancelar</button>
          <button class="b" @click="guardar" :disabled="guardando">{{ guardando ? 'Guardando…' : 'Guardar' }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.be{padding:20px;background:#fff;color:#0f172a;border-radius:14px}
.top{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-start}
h1{margin:0 0 4px;font-size:22px}.sub{margin:0 0 14px;color:#64748b;max-width:640px}
.acc{display:flex;gap:8px}
.b{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-weight:600;cursor:pointer}
.b.sec{background:#0f172a}.b:disabled{opacity:.5;cursor:default}
.kpis{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.k{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 18px;display:flex;flex-direction:column}
.k b{font-size:22px}.k span{font-size:12px;color:#64748b}
.wrap{overflow:auto}
table{width:100%;border-collapse:collapse;font-size:13px}
th{background:#f1f5f9;text-align:left;padding:8px;white-space:nowrap}td{padding:8px;border-bottom:1px solid #f1f5f9;vertical-align:middle}
.mono{font-family:ui-monospace,Consolas,monospace;font-size:12px}
.tag{margin-left:6px;font-size:10px;background:#e0e7ff;color:#3730a3;border-radius:6px;padding:1px 6px}
.est{border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;white-space:nowrap}
.est.ok{background:#dcfce7;color:#166534}.est.idle{background:#fef3c7;color:#92400e}
.est.nunca,.est.inactivo{background:#e2e8f0;color:#475569}
.ac{white-space:nowrap}.lnk{background:none;border:0;color:#2563eb;cursor:pointer;font-weight:600;padding:2px 6px}
.mut{color:#64748b}.err{color:#dc2626}.hint{color:#64748b;font-size:12px;margin:4px 0}
.modal-overlay{position:fixed;inset:0;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;z-index:50;padding:16px}
.modal{background:#fff;border-radius:14px;padding:20px;width:min(520px,100%);max-height:90vh;overflow:auto;display:flex;flex-direction:column;gap:10px}
.modal h2{margin:0 0 4px;font-size:18px}
.modal label{display:flex;flex-direction:column;font-size:12px;color:#64748b;gap:3px;flex:1}
.modal input:not([type=checkbox]){padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;color:#0f172a}
.fila{display:flex;gap:10px}.chk{flex-direction:row!important;align-items:center;gap:8px!important}
.pie{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
</style>
