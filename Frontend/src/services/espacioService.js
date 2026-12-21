import { apiRequest } from './apiClient'

const BASE = '/api/espacios'

export function obtenerSugerenciasEspacio() {
    return apiRequest(`${BASE}/sugerencias`)
}

export function obtenerEspacios() {
    return apiRequest(BASE)
}

export function obtenerEspacio(espacio_id) {
    return apiRequest(`${BASE}/${espacio_id}`)
}

export function crearEspacio(datos) {
    return apiRequest(BASE, { method: 'POST', body: datos })
}

export function actualizarEspacio(espacio_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}`, { method: 'PUT', body: datos })
}

export function eliminarEspacio(espacio_id) {
    return apiRequest(`${BASE}/${espacio_id}`, { method: 'DELETE' })
}

export function importarGrupoComoEspacio(grupo_id, tipo = 'otro') {
    return apiRequest(`${BASE}/importar-grupo`, { method: 'POST', body: { grupo_id, tipo } })
}

/* ---------- Participantes ---------- */

export function obtenerParticipantes(espacio_id, incluir_inactivos = false) {
    const query = incluir_inactivos ? '?incluir_inactivos=true' : ''
    return apiRequest(`${BASE}/${espacio_id}/participantes${query}`)
}

export function agregarParticipante(espacio_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/participantes`, { method: 'POST', body: datos })
}

export function actualizarParticipante(espacio_id, participante_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/participantes/${participante_id}`, { method: 'PUT', body: datos })
}

export function eliminarParticipante(espacio_id, participante_id) {
    return apiRequest(`${BASE}/${espacio_id}/participantes/${participante_id}`, { method: 'DELETE' })
}

/* ---------- Invitaciones por link (revocables) ---------- */

export function obtenerInvitaciones(espacio_id) {
    return apiRequest(`${BASE}/${espacio_id}/invitaciones`)
}

export function crearInvitacion(espacio_id, datos = {}) {
    return apiRequest(`${BASE}/${espacio_id}/invitaciones`, { method: 'POST', body: datos })
}

export function revocarInvitacion(espacio_id, invitacion_id) {
    return apiRequest(`${BASE}/${espacio_id}/invitaciones/${invitacion_id}`, { method: 'DELETE' })
}

/* ---------- Rutas publicas y reclamo ---------- */

export function obtenerInvitacionPublica(token) {
    return apiRequest(`/api/invitaciones/${token}`, { tokenOverride: '' })
}

export function aceptarInvitacion(token, datos = {}) {
    return apiRequest(`/api/invitaciones/${token}/aceptar`, { method: 'POST', body: datos })
}

export function reclamarInvitado(guest_token, user_token) {
    return apiRequest(`${BASE}/reclamar-invitado`, {
        method: 'POST',
        body: { guest_token },
        tokenOverride: user_token
    })
}

/* ---------- Listas del Espacio ---------- */

export function obtenerListasEspacio(espacio_id) {
    return apiRequest(`${BASE}/${espacio_id}/listas`)
}

export function crearListaEspacio(espacio_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/listas`, { method: 'POST', body: datos })
}

export function actualizarListaEspacio(espacio_id, lista_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/listas/${lista_id}`, { method: 'PUT', body: datos })
}

export function eliminarListaEspacio(espacio_id, lista_id) {
    return apiRequest(`${BASE}/${espacio_id}/listas/${lista_id}`, { method: 'DELETE' })
}

export function vincularListaAEspacio(espacio_id, lista_id) {
    return apiRequest(`${BASE}/${espacio_id}/listas/vincular`, { method: 'POST', body: { lista_id } })
}

export function agregarItemsListaEspacio(espacio_id, lista_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/listas/${lista_id}/items`, { method: 'POST', body: datos })
}

export function actualizarItemListaEspacio(espacio_id, lista_id, item_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/listas/${lista_id}/items/${item_id}`, { method: 'PUT', body: datos })
}

export function eliminarItemListaEspacio(espacio_id, lista_id, item_id) {
    return apiRequest(`${BASE}/${espacio_id}/listas/${lista_id}/items/${item_id}`, { method: 'DELETE' })
}

export function checkItemListaEspacio(espacio_id, lista_id, item_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/listas/${lista_id}/items/${item_id}/check`, { method: 'PATCH', body: datos })
}

/* ---------- Gastos, saldos y pagos del Espacio ---------- */

export function obtenerGastosEspacio(espacio_id, filtros = {}) {
    const params = new URLSearchParams()
    Object.entries(filtros).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') params.append(k, v)
    })
    const q = params.toString() ? `?${params.toString()}` : ''
    return apiRequest(`${BASE}/${espacio_id}/gastos${q}`)
}

export function crearGastoEspacio(espacio_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/gastos`, { method: 'POST', body: datos })
}

export function actualizarGastoEspacio(espacio_id, gasto_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/gastos/${gasto_id}`, { method: 'PUT', body: datos })
}

export function eliminarGastoEspacio(espacio_id, gasto_id) {
    return apiRequest(`${BASE}/${espacio_id}/gastos/${gasto_id}`, { method: 'DELETE' })
}

export function obtenerSaldosEspacio(espacio_id) {
    return apiRequest(`${BASE}/${espacio_id}/saldos`)
}

export function obtenerPagosEspacio(espacio_id) {
    return apiRequest(`${BASE}/${espacio_id}/pagos`)
}

export function registrarPagoEspacio(espacio_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/pagos`, { method: 'POST', body: datos })
}

export function anularPagoEspacio(espacio_id, pago_id) {
    return apiRequest(`${BASE}/${espacio_id}/pagos/${pago_id}/anular`, { method: 'PATCH' })
}

/* ---------- Gastos recurrentes y resumen mensual (Convivencia) ---------- */

export function obtenerRecurrentesEspacio(espacio_id, periodo) {
    const q = periodo ? `?periodo=${encodeURIComponent(periodo)}` : ''
    return apiRequest(`${BASE}/${espacio_id}/recurrentes${q}`)
}

export function crearRecurrenteEspacio(espacio_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/recurrentes`, { method: 'POST', body: datos })
}

export function actualizarRecurrenteEspacio(espacio_id, recurrente_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/recurrentes/${recurrente_id}`, { method: 'PUT', body: datos })
}

export function eliminarRecurrenteEspacio(espacio_id, recurrente_id) {
    return apiRequest(`${BASE}/${espacio_id}/recurrentes/${recurrente_id}`, { method: 'DELETE' })
}

export function cargarRecurrenteEnPeriodo(espacio_id, recurrente_id, datos) {
    return apiRequest(`${BASE}/${espacio_id}/recurrentes/${recurrente_id}/cargar`, { method: 'POST', body: datos })
}

export function obtenerResumenMensualEspacio(espacio_id, periodo) {
    const q = periodo ? `?periodo=${encodeURIComponent(periodo)}` : ''
    return apiRequest(`${BASE}/${espacio_id}/resumen-mensual${q}`)
}
