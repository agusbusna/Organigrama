import { colorSeguro } from '../../../utils/colores'
import { resolverOpcionesLista } from '../../../utils/opcionesLista'

export { resolverOpcionesLista }

export const ITEM_VACIO = { nombre: '', cantidad: '1', notas: '', responsables: [], directoACargar: false }

export function crearEdicionItem(item) {
    return {
        nombre: item.nombre,
        cantidad: String(item.cantidad),
        notas: item.notas || '',
        responsables: (item.responsables || []).map((relacion) => String(relacion.id_responsable))
    }
}

/* Misma cuenta que calcularResumenLista del backend, para poder reflejar los
   checks de forma optimista sin esperar la respuesta del servidor. */
export function calcularResumenLista(lista) {
    const items = lista.items || []
    const total_items = items.length
    const { cargar } = resolverOpcionesLista(lista)

    const etapa_1_completos = items.filter((item) => item.etapa_1).length
    const etapa_2_completos = items.filter((item) => item.etapa_2).length
    const pendientes = items.filter((item) => !item.etapa_2).length

    if (!cargar) {
        const porcentaje = total_items ? Math.round((etapa_2_completos / total_items) * 100) : 0

        return {
            total_items,
            total_comprar: 0,
            comprados: 0,
            porcentaje_comprar: 0,
            total_cargar: total_items,
            cargados: etapa_2_completos,
            porcentaje_carga: porcentaje,
            etapa_1_completos,
            etapa_2_completos,
            pendientes_etapa_1: 0,
            pendientes,
            para_cargar: pendientes,
            porcentaje_etapa_1: 0,
            porcentaje_etapa_2: porcentaje,
            completada: total_items > 0 && etapa_2_completos === total_items
        }
    }

    const items_comprar = items.filter((item) => !item.directo_a_cargar)
    const items_cargar = items.filter((item) => item.etapa_1)
    const comprados = items_comprar.filter((item) => item.etapa_1).length
    const cargados = items_cargar.filter((item) => item.etapa_2).length
    const pendientes_etapa_1 = total_items - etapa_1_completos
    const para_cargar = items_cargar.filter((item) => !item.etapa_2).length

    return {
        total_items,
        total_comprar: items_comprar.length,
        comprados,
        porcentaje_comprar: items_comprar.length ? Math.round((comprados / items_comprar.length) * 100) : 0,
        total_cargar: items_cargar.length,
        cargados,
        porcentaje_carga: items_cargar.length ? Math.round((cargados / items_cargar.length) * 100) : 0,
        etapa_1_completos,
        etapa_2_completos,
        pendientes_etapa_1,
        pendientes,
        para_cargar,
        porcentaje_etapa_1: total_items ? Math.round((etapa_1_completos / total_items) * 100) : 0,
        porcentaje_etapa_2: total_items ? Math.round((etapa_2_completos / total_items) * 100) : 0,
        completada: total_items > 0 && etapa_2_completos === total_items
    }
}

export function calcularDatosLista(lista) {
    const opciones = resolverOpcionesLista(lista)
    const resumen = lista.resumen || calcularResumenLista(lista)
    const items = lista.items || []

    const vistaCompra = lista.nombre_etapa_1 || 'Preparar'
    const itemsCompra = opciones.cargar ? items.filter((item) => !item.directo_a_cargar) : []
    const pendientesCompra = itemsCompra.filter((item) => !item.etapa_1)
    const comprados = itemsCompra.filter((item) => item.etapa_1)
    const itemsEnCarga = opciones.cargar ? items.filter((item) => item.etapa_1) : items
    const paraCargar = itemsEnCarga.filter((item) => !item.etapa_2)
    const cargados = itemsEnCarga.filter((item) => item.etapa_2)
    const porcentajeComprar = opciones.cargar
        ? (resumen.porcentaje_comprar ?? (itemsCompra.length ? Math.round((comprados.length / itemsCompra.length) * 100) : 0))
        : 0
    const porcentajeCarga = resumen.porcentaje_carga
        ?? (itemsEnCarga.length ? Math.round((cargados.length / itemsEnCarga.length) * 100) : 0)
    const hayMarcasLista = items.some((item) =>
        item.etapa_2 ||
        (opciones.cargar && !item.directo_a_cargar && item.etapa_1) ||
        (opciones.responsables && (item.responsables || []).some((relacion) => relacion.llevado))
    )

    const rol = lista.rol || 'creador'
    const esCreador = rol === 'creador'
    const puedeEditar = esCreador || rol === 'editar'
    const compartidos = lista.compartidos || []
    const creador = typeof lista.fk_id_creador === 'object' && lista.fk_id_creador !== null
        ? lista.fk_id_creador
        : null

    return {
        opciones,
        resumen,
        items,
        vistaCompra,
        itemsCompra,
        pendientesCompra,
        comprados,
        itemsEnCarga,
        paraCargar,
        cargados,
        porcentajeComprar,
        porcentajeCarga,
        hayMarcasLista,
        rol,
        esCreador,
        puedeEditar,
        compartidos,
        creador
    }
}

/* Grupos por responsable, pestañas de filtro y entradas de la pestaña activa. */
export function calcularDatosResponsables(items, responsablesCatalogo, tabResponsable) {
    const listaItems = items || []
    const responsablesPorId = new Map()

    listaItems.forEach((item) => {
        (item.responsables || []).forEach((relacion) => {
            const clave = String(relacion.id_responsable)

            if (!responsablesPorId.has(clave)) {
                const enCatalogo = (responsablesCatalogo || []).find(
                    (responsable) => String(responsable._id) === clave
                )

                responsablesPorId.set(clave, {
                    id: clave,
                    nombre: relacion.nombre || enCatalogo?.nombre || 'Responsable',
                    color: relacion.color || enCatalogo?.color || null,
                    asignaciones: []
                })
            }

            responsablesPorId.get(clave).asignaciones.push({ item, relacion })
        })
    })

    const gruposResponsables = [...responsablesPorId.values()].map((grupo, indice) => ({
        ...grupo,
        color: colorSeguro(grupo.color, indice)
    }))
    const itemsSinAsignar = listaItems.filter((item) => (item.responsables || []).length === 0)
    const tabsEvento = [
        {
            id: 'todos',
            etiqueta: 'Todos',
            hechos: listaItems.filter((item) => item.etapa_2).length,
            total: listaItems.length
        },
        ...gruposResponsables.map((grupo) => ({
            id: `resp:${grupo.id}`,
            etiqueta: grupo.nombre,
            color: grupo.color,
            hechos: grupo.asignaciones.filter(({ relacion }) => relacion.llevado).length,
            total: grupo.asignaciones.length
        })),
        ...(itemsSinAsignar.length > 0
            ? [{
                id: 'sin-asignar',
                etiqueta: 'Sin asignar',
                hechos: itemsSinAsignar.filter((item) => item.etapa_2).length,
                total: itemsSinAsignar.length
            }]
            : [])
    ]
    const tabEventoActual = tabsEvento.some((opcion) => opcion.id === tabResponsable) ? tabResponsable : 'todos'
    const tabEventoInfo = tabsEvento.find((opcion) => opcion.id === tabEventoActual)
    const hayMarcasEvento = listaItems.some(
        (item) => item.etapa_2 || (item.responsables || []).some((relacion) => relacion.llevado)
    )

    let entradasTabEvento

    if (tabEventoActual === 'todos') {
        entradasTabEvento = listaItems.map((item) => ({ item, relacion: null }))
    } else if (tabEventoActual === 'sin-asignar') {
        entradasTabEvento = itemsSinAsignar.map((item) => ({ item, relacion: null }))
    } else {
        const grupoActivo = gruposResponsables.find((grupo) => `resp:${grupo.id}` === tabEventoActual)
        entradasTabEvento = grupoActivo ? grupoActivo.asignaciones : []
    }

    const entradasPendientes = entradasTabEvento.filter(({ item, relacion }) =>
        relacion ? !relacion.llevado : !item.etapa_2
    )
    const entradasListas = entradasTabEvento.filter(({ item, relacion }) =>
        relacion ? relacion.llevado : Boolean(item.etapa_2)
    )
    const tabEventoCompleta = entradasTabEvento.length > 0 && tabEventoInfo && tabEventoInfo.hechos === tabEventoInfo.total

    return {
        items: listaItems,
        gruposResponsables,
        itemsSinAsignar,
        tabsEvento,
        tabEventoActual,
        tabEventoInfo,
        hayMarcasEvento,
        entradasTabEvento,
        entradasPendientes,
        entradasListas,
        tabEventoCompleta
    }
}

/* Alias para no romper imports anteriores. */
export const calcularDatosEvento = calcularDatosResponsables

function sincronizarItemResponsablesOptimista(item, opciones, ahora) {
    const relaciones = item.responsables || []
    const completo = relaciones.length > 0 && relaciones.every((relacion) => relacion.llevado)
    item.etapa_2 = completo

    if (completo) {
        if (opciones.cargar && !item.etapa_1) {
            item.etapa_1 = true
            item.fecha_etapa_1 = ahora
        }

        const fechas = relaciones
            .map((relacion) => relacion.fecha_llevado)
            .filter(Boolean)
            .map((fecha) => new Date(fecha).getTime())
            .filter((valor) => Number.isFinite(valor))

        item.fecha_etapa_2 = fechas.length ? new Date(Math.max(...fechas)).toISOString() : ahora
    } else {
        item.fecha_etapa_2 = null
    }
}

function aplicarCheckDirectoOptimista(item, { etapa, valor, opciones, ahora }) {
    if (etapa === 1) {
        if (valor) {
            if (!item.etapa_1) item.fecha_etapa_1 = ahora
            item.etapa_1 = true
        } else {
            item.etapa_1 = false
            item.fecha_etapa_1 = null
            item.etapa_2 = false
            item.fecha_etapa_2 = null
        }
        return
    }

    if (valor) {
        if (opciones.cargar && !item.etapa_1) {
            item.etapa_1 = true
            item.fecha_etapa_1 = ahora
        }
        if (!item.etapa_2) item.fecha_etapa_2 = ahora
        item.etapa_2 = true
    } else {
        item.etapa_2 = false
        item.fecha_etapa_2 = null
    }
}

function aplicarCheckItem(item, { etapa, valor, relacionId, opciones, ahora }) {
    const relaciones = item.responsables || []

    if (opciones.responsables && relaciones.length > 0) {
        if (relacionId !== null && relacionId !== undefined) {
            const relacion = relaciones.find(
                (registro) => String(registro.id_responsable) === String(relacionId)
            )

            if (!relacion) return

            relacion.llevado = valor
            relacion.fecha_llevado = valor ? (relacion.fecha_llevado || ahora) : null
            sincronizarItemResponsablesOptimista(item, opciones, ahora)
            return
        }

        if (etapa === 1 && opciones.cargar) {
            if (valor) {
                if (!item.etapa_1) item.fecha_etapa_1 = ahora
                item.etapa_1 = true
                sincronizarItemResponsablesOptimista(item, opciones, ahora)
            } else {
                item.etapa_1 = false
                item.fecha_etapa_1 = null
                item.etapa_2 = false
                item.fecha_etapa_2 = null
            }
        }
        return
    }

    aplicarCheckDirectoOptimista(item, { etapa, valor, opciones, ahora })
}

/* Aplica un check de forma optimista sobre una copia de la lista, replicando
   las reglas del backend y recalculando el resumen. */
export function aplicarCheckOptimista(lista, { itemId, etapa = 2, valor, relacionId = null }) {
    if (!lista) return lista

    const opciones = resolverOpcionesLista(lista)
    const ahora = new Date().toISOString()
    let encontrado = false

    const items = (lista.items || []).map((item) => {
        if (String(item._id) !== String(itemId)) return item

        encontrado = true
        const actualizado = {
            ...item,
            responsables: (item.responsables || []).map((relacion) => ({ ...relacion }))
        }

        aplicarCheckItem(actualizado, { etapa, valor, relacionId, opciones, ahora })
        return actualizado
    })

    if (!encontrado) return lista

    const actualizada = { ...lista, items }
    actualizada.resumen = calcularResumenLista(actualizada)
    return actualizada
}
