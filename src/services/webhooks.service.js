import api from './api.js'

export const webhooksService = {
  async empleados(params) {
    const { data } = await api.get('/webhooks-panel/empleados', { params, timeout: 60000 })
    return data // { data, resumen, ultimo_aviso }
  },
  async checadas(params) {
    const { data } = await api.get('/webhooks-panel/checadas', { params, timeout: 60000 })
    return data // { data, resumen, configurado }
  },
}
