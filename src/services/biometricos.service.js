import api from './api.js'

export const biometricosService = {
  async equipos() {
    const { data } = await api.get('/biometricos/equipos')
    return data.data
  },
  async crearEquipo(body) {
    const { data } = await api.post('/biometricos/equipos', body)
    return data
  },
  async actualizarEquipo(id, body) {
    const { data } = await api.put(`/biometricos/equipos/${id}`, body)
    return data
  },
  async serviciosEquipos() {
    const { data } = await api.get('/biometricos/servicios')
    return data.data // [{ id, servicio, latitud, longitud }]
  },
  async gwSyncEquipos() {
    const { data } = await api.post('/biometricos/gw/sync-equipos', {}, { timeout: 60000 })
    return data
  },
  async gwEquipos() {
    const { data } = await api.get('/biometricos/gw/equipos', { timeout: 60000 })
    return data.data
  },
  async gwPersonas(device) {
    const { data } = await api.get('/biometricos/gw/personas', { params: { device }, timeout: 90000 })
    return data.data
  },
  async gwPasar(body) {
    const { data } = await api.post('/biometricos/gw/pasar', body, { timeout: 300000 })
    return data.data
  },
  async gwEnviar(body) {
    const { data } = await api.post('/biometricos/gw/enviar', body, { timeout: 180000 })
    return data
  },
  async gwAlta(formData) {
    const { data } = await api.post('/biometricos/gw/alta', formData, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000 })
    return data // { id_biometrico, data: [...] }
  },
  async deEmpleado(id) {
    const { data } = await api.get(`/biometricos/empleado/${id}`)
    return data.data // { disponible, hoy, total, ultimas }
  },
  async asistencia(params) {
    const { data } = await api.get('/biometricos/asistencia', { params, timeout: 60000 })
    return data // { data, resumen, truncado }
  },
  async marcaciones(params) {
    const { data } = await api.get('/biometricos/marcaciones', { params, timeout: 60000 })
    return data // { data, truncado }
  },
}
