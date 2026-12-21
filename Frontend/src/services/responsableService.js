import { apiRequest } from './apiClient'

const BASE = '/api/responsables'

export function obtenerResponsables() {
    return apiRequest(BASE)
}

export function crearResponsable(nombre) {
    return apiRequest(BASE, { method: 'POST', body: { nombre } })
}

export function actualizarColorResponsable(responsable_id, color) {
    return apiRequest(`${BASE}/${responsable_id}`, { method: 'PATCH', body: { color } })
}
