import api from './api.js'

export const webhooksService = {
  async empleados(params) {
    const { data } = await api.get('/webhooks-panel/empleados', { params, timeout: 60000 })
    return data // { data, resumen, ultimo_aviso }
  },
  async avisos() {
    const { data } = await api.get('/webhooks-panel/avisos')
    return data.data // { nuevos, errores, sin_ubicacion, info_por_llenar, sin_rostro, checadas_sin_sede, checadas_rechazadas }
  },
  async checadas(params) {
    const { data } = await api.get('/webhooks-panel/checadas', { params, timeout: 60000 })
    return data // { data, resumen, configurado }
  },
}
