<script setup>
import { ref, computed } from 'vue'

// Marcaciones del biométrico de un empleado, agrupadas por turno. Desplegable para no ocupar espacio.
const props = defineProps({
  datos:   { type: Object, required: true },   // { hoy, total, ultimas, jornadas, turno, duracion }
  abierto: { type: Boolean, default: false },
})
const open = ref(props.abierto)
const verMarcaciones = ref(false)

const fecha = v => { const [y, m, d] = String(v || '').slice(0, 10).split('-'); return d && m && y ? `${d}/${m}/${y}` : '—' }
const hm = v => v ? String(v).slice(11, 16) : '—'
const otroDia = j => j.salida && String(j.salida).slice(0, 10) !== String(j.entrada).slice(0, 10)
const fmtMin = m => { const h = Math.floor(m / 60), mm = m % 60; return h ? `${h}h ${mm}min` : `${mm}min` }
const metodo = m => ({ faceOrFpOrCardOrPw: 'Rostro / huella / tarjeta', face: 'Rostro', fp: 'Huella', card: 'Tarjeta', pw: 'Contraseña' }[m] || m || '')
const estado = { completa: ['ok', 'Completa'], en_turno: ['info', 'En turno'], sin_salida: ['warn', 'Sin salida'] }

const ultimo = computed(() => (props.datos.jornadas || [])[0] || null)
const turnoTxt = computed(() => props.datos.turno ? `Turno ${props.datos.turno}` + (props.datos.duracion ? ` · ${props.datos.duracion} h` : '') : 'Sin turno asignado')
</script>

<template>
  <div class="bm" :class="{ abierto: open }">
    <button class="cab" @click="open = !open" :aria-expanded="open">
      <span class="ic"><i class="ti ti-fingerprint"></i></span>
      <span class="tit">
        <span class="fila1">
          <b>Entrada y salida con biométrico</b>
          <span class="tag">BIOMÉTRICO</span>
        </span>
        <span v-if="!open" class="resumen">
          <template v-if="ultimo">Último turno {{ fecha(ultimo.entrada) }} · Entrada <b>{{ hm(ultimo.entrada) }}</b> · Salida <b>{{ ultimo.salida ? hm(ultimo.salida) : '—' }}</b></template>
          <template v-else>Sin marcaciones del biométrico</template>
        </span>
        <span v-else class="resumen">{{ turnoTxt }}</span>
      </span>
      <span class="cnt">{{ datos.hoy }} hoy · {{ datos.total }} en total</span>
      <i class="ti chev" :class="open ? 'ti-chevron-up' : 'ti-chevron-down'"></i>
    </button>

    <div v-if="open" class="cuerpo">
      <p v-if="!(datos.jornadas || []).length" class="vacio">Aún no hay marcaciones del biométrico de este empleado.</p>

      <div v-for="j in datos.jornadas" :key="j.entrada" class="jor">
        <span class="pill" :class="estado[j.estado][0]">{{ estado[j.estado][1] }}</span>
        <span class="f">{{ fecha(j.entrada) }}</span>
        <span class="hmz">Entrada <b>{{ hm(j.entrada) }}</b></span>
        <span class="hmz">Salida <b>{{ j.salida ? hm(j.salida) : '—' }}</b><small v-if="otroDia(j)"> (día siguiente)</small></span>
        <span class="det">
          <template v-if="j.horas">{{ j.horas }} h trabajadas</template>
          <template v-else-if="j.esperada">Salida esperada {{ hm(j.esperada) }}</template>
        </span>
        <span v-if="j.anticipada_min" class="ant"><i class="ti ti-alert-triangle"></i> Salida anticipada · {{ fmtMin(j.anticipada_min) }}</span>
      </div>

      <button v-if="(datos.ultimas || []).length" class="mas" @click="verMarcaciones = !verMarcaciones">
        <i class="ti" :class="verMarcaciones ? 'ti-chevron-up' : 'ti-chevron-down'"></i>
        {{ verMarcaciones ? 'Ocultar' : 'Ver' }} últimas marcaciones ({{ datos.ultimas.length }})
      </button>
      <div v-if="verMarcaciones" class="marc">
        <div v-for="m in datos.ultimas" :key="m.id" class="mrow">
          <span class="hora">{{ String(m.hora).slice(0, 8) }}</span>
          <span class="f">{{ fecha(m.fecha) }}</span>
          <span class="eq">{{ m.equipo || metodo(m.metodo) || '—' }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bm { border: 0.5px solid var(--bdr2); border-radius: 12px; background: var(--bg2); overflow: hidden; }
.bm.abierto { border-color: var(--acc); }
.cab { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; background: transparent; border: 0; cursor: pointer; text-align: left; font-family: inherit; color: var(--tx0); }
.cab:hover { background: var(--bg3); }
.ic { width: 34px; height: 34px; border-radius: 10px; background: var(--acc-dim); color: var(--acc); display: grid; place-items: center; font-size: 18px; flex: none; }
.tit { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.fila1 { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; }
.fila1 b { font-weight: 600; color: var(--tx0); }
.tag { font-size: 10px; font-weight: 700; letter-spacing: .5px; color: var(--acc); background: var(--acc-dim); border: 0.5px solid var(--acc); border-radius: 6px; padding: 1px 7px; }
.resumen { font-size: 12px; color: var(--tx2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .resumen b { color: var(--tx0); }
.cnt { font-size: 12px; color: var(--tx2); white-space: nowrap; }
.chev { color: var(--tx2); font-size: 16px; }
.cuerpo { padding: 4px 14px 12px; border-top: 0.5px solid var(--bdr); display: flex; flex-direction: column; gap: 2px; }
.vacio { font-size: 12px; color: var(--tx2); margin: 10px 0 4px; }
.jor { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 14px; padding: 9px 0; border-bottom: 0.5px solid var(--bdr); font-size: 13px; color: var(--tx1); }
.jor:last-of-type { border-bottom: 0; }
.f { color: var(--tx2); font-size: 12px; min-width: 82px; }
.hmz b { color: var(--tx0); font-variant-numeric: tabular-nums; } .hmz small { color: var(--tx3); }
.det { color: var(--tx2); font-size: 12px; flex: 1; min-width: 120px; }
.pill { font-size: 11px; font-weight: 600; padding: 3px 10px; border-radius: 20px; white-space: nowrap; }
.pill.ok { background: var(--grn-dim); color: var(--grn); } .pill.info { background: var(--acc-dim); color: var(--acc); } .pill.warn { background: var(--amb-dim); color: var(--amb); }
.ant { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; color: var(--amb); background: var(--amb-dim); border: 0.5px solid var(--amb); border-radius: 20px; padding: 3px 10px; white-space: nowrap; }
.mas { align-self: flex-start; margin-top: 8px; background: transparent; border: 0.5px solid var(--bdr2); color: var(--tx1); border-radius: 8px; padding: 6px 12px; font-size: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; font-family: inherit; }
.mas:hover { background: var(--bg3); color: var(--tx0); }
.marc { margin-top: 6px; border: 0.5px solid var(--bdr); border-radius: 10px; overflow: hidden; }
.mrow { display: flex; align-items: center; gap: 14px; padding: 7px 12px; border-bottom: 0.5px solid var(--bdr); font-size: 12px; }
.mrow:last-child { border-bottom: 0; }
.hora { color: var(--tx0); font-weight: 600; font-variant-numeric: tabular-nums; min-width: 66px; }
.eq { color: var(--tx1); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
