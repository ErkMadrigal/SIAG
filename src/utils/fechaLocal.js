// Fecha en HORA LOCAL (YYYY-MM-DD). toISOString() usa UTC y después de las 6 pm en México ya marca el día siguiente.
export function fechaLocal(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}
