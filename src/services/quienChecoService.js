import api from './api.js'

export const quienChecoService = {
  /** Empleados con registros en una ubicación y fecha (AAAA-MM-DD). */
  async lista(ubicacion, fecha) {
    const { data } = await api.get('/biometrico/ubicacion-checadas', { params: { ubicacion, fecha }, timeout: 60000 })
    return data // { ubicacion, fecha, total, dentro, fuera, data: [...] }
  },
}
