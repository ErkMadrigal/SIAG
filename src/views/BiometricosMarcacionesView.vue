<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { biometricosService as svc } from '@/services/biometricos.service'

const route = useRoute()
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

const sinLigar = computed(() => filas.value.filter(f => !f.id_empleado).length)
const personas = computed(() => new Set(filas.value.map(f => f.empleado_no)).size)
const hora = v => v ? String(v).slice(11, 19) : ''
const dia = v => v ? String(v).slice(0, 10) : ''
const metodo = m => ({ faceOrFpOrCardOrPw: 'Rostro / huella / tarjeta', face: 'Rostro', fp: 'Huella', card: 'Tarjeta', pw: 'Contraseña' }[m] || m || '')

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

onMounted(async () => {
  try { equipos.value = await svc.equipos() } catch { /* sin migración */ }
  consultar()
})
</script>

<template>
  <div class="bm">
    <h1>Marcaciones del biométrico</h1>
    <p class="sub">Quién marcó en los equipos Hikvision. Las marcaciones sin empleado ligado son personas del equipo cuyo número aún no está asignado como <b>ID biométrico</b> en SIAG.</p>

    <div class="barra">
      <label>Desde <input type="date" v-model="desde" /></label>
      <label>Hasta <input type="date" v-model="hasta" /></label>
      <label>Equipo
        <select v-model="idEquipo">
          <option value="">Todos</option>
          <option v-for="e in equipos" :key="e.id" :value="String(e.id)">{{ e.nombre }}</option>
        </select>
      </label>
      <input class="q" v-model="q" placeholder="Buscar empleado, número o ID del equipo" @keydown.enter="consultar" />
      <label class="chk"><input type="checkbox" v-model="sinAsignar" /> Solo sin ligar</label>
      <button class="b" @click="consultar" :disabled="cargando">{{ cargando ? 'Consultando…' : 'Consultar' }}</button>
      <button class="b sec" @click="exportar" :disabled="!filas.length">Exportar Excel</button>
    </div>

    <p v-if="error" class="err">{{ error }}</p>
    <p v-if="truncado" class="warn">Hay más de 5,000 marcaciones; se muestran las más recientes. Acota el rango de fechas.</p>
    <p v-if="consultado && !filas.length && !error" class="mut">Sin marcaciones en ese rango.</p>

    <div v-if="filas.length" class="resumen">
      <span><b>{{ filas.length.toLocaleString('es-MX') }}</b> marcaciones</span>
      <span><b>{{ personas }}</b> personas</span>
      <span v-if="sinLigar" class="warn"><b>{{ sinLigar }}</b> sin ligar a un empleado</span>
    </div>

    <div v-if="filas.length" class="wrap">
      <table>
        <thead><tr><th>Fecha</th><th>Hora</th><th>No. empleado</th><th>Empleado</th><th>ID equipo</th><th>Nombre en el equipo</th><th>Equipo</th><th>Método</th></tr></thead>
        <tbody>
          <tr v-for="f in filas" :key="f.id" :class="{ sin: !f.id_empleado }">
            <td>{{ dia(f.fecha_evento) }}</td>
            <td><b>{{ hora(f.fecha_evento) }}</b></td>
            <td>{{ f.numero || '—' }}</td>
            <td>{{ f.empleado || 'Sin ligar' }}</td>
            <td class="mono">{{ f.empleado_no }}</td>
            <td>{{ f.nombre_equipo }}</td>
            <td>{{ f.equipo || '—' }}</td>
            <td>{{ metodo(f.metodo) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.bm{padding:20px;background:#fff;color:#0f172a;border-radius:14px}h1{margin:0 0 4px;font-size:22px}.sub{margin:0 0 14px;color:#64748b;max-width:700px}
.barra{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin-bottom:12px}
.barra label{display:flex;flex-direction:column;font-size:12px;color:#64748b;gap:2px}
.barra input:not([type=checkbox]),.barra select{padding:7px 9px;border:1px solid #cbd5e1;border-radius:8px}.q{min-width:240px;flex:1}
.chk{flex-direction:row!important;align-items:center;gap:6px!important;padding-bottom:8px}
.b{background:#2563eb;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-weight:600;cursor:pointer}
.b.sec{background:#0f172a}.b:disabled{opacity:.5;cursor:default}
.resumen{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 10px;color:#334155}
.wrap{overflow:auto;max-height:65vh}
table{width:100%;border-collapse:collapse;font-size:13px}
th{position:sticky;top:0;background:#f1f5f9;text-align:left;padding:8px;white-space:nowrap}td{padding:6px 8px;border-bottom:1px solid #f1f5f9}
tr.sin td{background:#fffbeb}.mono{font-family:ui-monospace,Consolas,monospace;font-size:12px}
.mut{color:#64748b}.err{color:#dc2626}.warn{color:#b45309}
</style>
