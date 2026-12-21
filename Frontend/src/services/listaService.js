import { apiRequest, construirQueryString } from './apiClient'

const BASE = '/api/listas'

export function obtenerListas(filtros = {}) {
    return apiRequest(`${BASE}${construirQueryString(filtros)}`)
}

export function obtenerLista(lista_id) {
    return apiRequest(`${BASE}/${lista_id}`)
}

export function obtenerListaParaCargar(lista_id) {
    return apiRequest(`${BASE}/${lista_id}/para-cargar`)
}

export function crearLista(datos) {
    return apiRequest(BASE, { method: 'POST', body: datos })
}

export function actualizarLista(lista_id, datos) {
    return apiRequest(`${BASE}/${lista_id}`, { method: 'PUT', body: datos })
}

export function eliminarLista(lista_id) {
    return apiRequest(`${BASE}/${lista_id}`, { method: 'DELETE' })
}

export function agregarItem(lista_id, item) {
    return apiRequest(`${BASE}/${lista_id}/items`, { method: 'POST', body: item })
}

export function actualizarItem(lista_id, item_id, item) {
    return apiRequest(`${BASE}/${lista_id}/items/${item_id}`, { method: 'PUT', body: item })
}

export function eliminarItem(lista_id, item_id) {
    return apiRequest(`${BASE}/${lista_id}/items/${item_id}`, { method: 'DELETE' })
}

export function checkearItem(lista_id, item_id, etapa, valor) {
    const body = valor === undefined ? { etapa } : { etapa, valor }
    return apiRequest(`${BASE}/${lista_id}/items/${item_id}/check`, { method: 'PATCH', body })
}

/* Listas de evento: marca el llevado de un responsable ({ responsable_id, valor? })
   o de un ítem sin asignar ({ valor? }). */
export function checkearItemEvento(lista_id, item_id, datos = {}) {
    return apiRequest(`${BASE}/${lista_id}/items/${item_id}/check`, { method: 'PATCH', body: datos })
}

export function reiniciarLista(lista_id) {
    return apiRequest(`${BASE}/${lista_id}/reiniciar`, { method: 'POST' })
}

/* Desmarca solo la vista "Cargar" (etapa 2) para volver a controlar la carga. */
export function cargarDeNuevoLista(lista_id) {
    return apiRequest(`${BASE}/${lista_id}/cargar-de-nuevo`, { method: 'POST' })
}

export function guardarListaComoPlantilla(lista_id, datos = {}) {
    return apiRequest(`${BASE}/${lista_id}/guardar-como-plantilla`, { method: 'POST', body: datos })
}

/* ---------- Compartir lista ---------- */

export function obtenerCompartidosLista(lista_id) {
    return apiRequest(`${BASE}/${lista_id}/compartidos`)
}

export function compartirLista(lista_id, datos) {
    return apiRequest(`${BASE}/${lista_id}/compartidos`, { method: 'POST', body: datos })
}

export function actualizarCompartidoLista(lista_id, usuario_id, permiso) {
    return apiRequest(`${BASE}/${lista_id}/compartidos/${usuario_id}`, { method: 'PUT', body: { permiso } })
}

export function quitarCompartidoLista(lista_id, usuario_id) {
    return apiRequest(`${BASE}/${lista_id}/compartidos/${usuario_id}`, { method: 'DELETE' })
}
