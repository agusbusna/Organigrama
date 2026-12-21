import { apiRequest, construirQueryString } from './apiClient'

const BASE = '/api/plantillas'

export function obtenerPlantillas(filtros = {}) {
    return apiRequest(`${BASE}${construirQueryString(filtros)}`)
}

export function obtenerPlantilla(plantilla_id) {
    return apiRequest(`${BASE}/${plantilla_id}`)
}

export function crearPlantilla(datos) {
    return apiRequest(BASE, { method: 'POST', body: datos })
}

export function actualizarPlantilla(plantilla_id, datos) {
    return apiRequest(`${BASE}/${plantilla_id}`, { method: 'PUT', body: datos })
}

export function eliminarPlantilla(plantilla_id) {
    return apiRequest(`${BASE}/${plantilla_id}`, { method: 'DELETE' })
}

export function clonarPlantilla(plantilla_id, datos = {}) {
    return apiRequest(`${BASE}/${plantilla_id}/clonar`, { method: 'POST', body: datos })
}

/* ---------- Sugerencias ---------- */

export function obtenerSugerencias(plantilla_id, filtros = {}) {
    return apiRequest(`${BASE}/${plantilla_id}/sugerencias${construirQueryString(filtros)}`)
}

export function crearSugerencia(plantilla_id, datos) {
    return apiRequest(`${BASE}/${plantilla_id}/sugerencias`, { method: 'POST', body: datos })
}

export function aceptarSugerencia(plantilla_id, sugerencia_id, respuesta = '') {
    return apiRequest(`${BASE}/${plantilla_id}/sugerencias/${sugerencia_id}/aceptar`, {
        method: 'PATCH',
        body: { respuesta }
    })
}

export function rechazarSugerencia(plantilla_id, sugerencia_id, respuesta = '') {
    return apiRequest(`${BASE}/${plantilla_id}/sugerencias/${sugerencia_id}/rechazar`, {
        method: 'PATCH',
        body: { respuesta }
    })
}

export function retirarSugerencia(plantilla_id, sugerencia_id) {
    return apiRequest(`${BASE}/${plantilla_id}/sugerencias/${sugerencia_id}`, {
        method: 'DELETE'
    })
}
