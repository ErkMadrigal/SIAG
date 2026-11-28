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
