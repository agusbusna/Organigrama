import { apiRequest, construirQueryString } from './apiClient'

const BASE = '/api/cuentas-claras'

/* ---------- Grupos ---------- */

export function obtenerGrupos() {
    return apiRequest(`${BASE}/grupos`)
}

export function obtenerGrupo(grupo_id) {
    return apiRequest(`${BASE}/grupos/${grupo_id}`)
}

export function crearGrupo(datos) {
    return apiRequest(`${BASE}/grupos`, { method: 'POST', body: datos })
}

export function actualizarGrupo(grupo_id, datos) {
    return apiRequest(`${BASE}/grupos/${grupo_id}`, { method: 'PUT', body: datos })
}

export function eliminarGrupo(grupo_id) {
    return apiRequest(`${BASE}/grupos/${grupo_id}`, { method: 'DELETE' })
}

/* ---------- Personas ---------- */

export function obtenerPersonas(grupo_id) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/personas`)
}

export function agregarPersona(grupo_id, datos) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/personas`, { method: 'POST', body: datos })
}

export function actualizarPersona(grupo_id, persona_id, datos) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/personas/${persona_id}`, { method: 'PUT', body: datos })
}

export function eliminarPersona(grupo_id, persona_id) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/personas/${persona_id}`, { method: 'DELETE' })
}

/* ---------- Gastos ---------- */

export function obtenerGastos(grupo_id, filtros = {}) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/gastos${construirQueryString(filtros)}`)
}

export function crearGasto(grupo_id, datos) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/gastos`, { method: 'POST', body: datos })
}

export function actualizarGasto(grupo_id, gasto_id, datos) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/gastos/${gasto_id}`, { method: 'PUT', body: datos })
}

export function eliminarGasto(grupo_id, gasto_id) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/gastos/${gasto_id}`, { method: 'DELETE' })
}

/* ---------- Balances y estadisticas ---------- */

export function obtenerBalances(grupo_id) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/balances`)
}

export function obtenerEstadisticas(grupo_id, filtros = {}) {
    return apiRequest(`${BASE}/grupos/${grupo_id}/estadisticas${construirQueryString(filtros)}`)
}
