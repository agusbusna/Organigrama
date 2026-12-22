import { useCallback, useRef, useState } from 'react'
import {
    actualizarItem,
    agregarItem,
    checkearItem,
    checkearItemEvento,
    eliminarItem
} from '../../../services/listaService'
import { aplicarCheckOptimista } from '../utils/listaDerivados'

/* Operaciones sobre items: alta, edicion, baja y checks.
   Los checks se aplican de forma optimista y las peticiones se encolan para
   que respuestas rapidas de distintos items no se pisen entre si. */
export default function useItems({
    listaId,
    opciones,
    reemplazarLista,
    registrarPendiente,
    quitarPendiente,
    resolverPendiente,
    limpiarAvisos,
    setError,
    setMensaje,
    setPlantillaCreada,
    refrescarCatalogoResponsables,
    setTab
}) {
    const [editandoItemId, setEditandoItemId] = useState(null)
    const contadorOperacionesRef = useRef(0)
    const colaRef = useRef(Promise.resolve())
    const usaResponsables = Boolean(opciones?.responsables)
    const usaCarga = Boolean(opciones?.cargar)

    const encolar = useCallback((tarea) => {
        const siguiente = colaRef.current.then(tarea, tarea)
        colaRef.current = siguiente.catch(() => {})
        return siguiente
    }, [])

    const abrirEdicionItem = useCallback((item) => {
        setEditandoItemId(item._id)
    }, [])

    const cerrarEdicionItem = useCallback(() => {
        setEditandoItemId(null)
    }, [])

    const alternarCheck = useCallback((item, etapa) => {
        limpiarAvisos()
        setPlantillaCreada(null)

        const valor = etapa === 1 ? !item.etapa_1 : !item.etapa_2
        const operacion = {
            id: ++contadorOperacionesRef.current,
            itemId: String(item._id),
            aplicar: (actual) => aplicarCheckOptimista(actual, {
                itemId: item._id,
                etapa,
                valor
            })
        }

        registrarPendiente(operacion)

        encolar(async () => {
            const data = await checkearItem(listaId, item._id, etapa, valor)

            if (!data.ok) {
                quitarPendiente(operacion.id)
                setError(data.message)
                return
            }

            resolverPendiente(operacion.id, data.data.lista)

            const itemActualizado = data.data.item

            if (etapa === 1 && itemActualizado.etapa_1) {
                setMensaje(`"${item.nombre}" pasó a la etapa «${data.data.lista.nombre_etapa_2}».`)
            } else if (etapa === 2 && itemActualizado.etapa_2) {
                setMensaje(`"${item.nombre}" quedó marcado como ${data.data.lista.nombre_etapa_2.toLowerCase()}.`)
            }
        })
    }, [
        encolar,
        limpiarAvisos,
        listaId,
        quitarPendiente,
        registrarPendiente,
        resolverPendiente,
        setError,
        setMensaje,
        setPlantillaCreada
    ])

    const alternarCheckEvento = useCallback((item, relacion) => {
        limpiarAvisos()
        setPlantillaCreada(null)

        const valor = relacion ? !relacion.llevado : !item.etapa_2
        const datos = relacion
            ? { responsable_id: relacion.id_responsable, valor }
            : { etapa: 2, valor }
        const operacion = {
            id: ++contadorOperacionesRef.current,
            itemId: String(item._id),
            aplicar: (actual) => aplicarCheckOptimista(actual, {
                itemId: item._id,
                valor,
                relacionId: relacion ? relacion.id_responsable : null
            })
        }

        registrarPendiente(operacion)

        encolar(async () => {
            const data = await checkearItemEvento(listaId, item._id, datos)

            if (!data.ok) {
                quitarPendiente(operacion.id)
                setError(data.message)
                return
            }

            resolverPendiente(operacion.id, data.data.lista)

            const itemActualizado = data.data.item
            const nombreEtapa = data.data.lista.nombre_etapa_2.toLowerCase()

            if (relacion) {
                const actualizada = (itemActualizado.responsables || []).find(
                    (registro) => String(registro.id_responsable) === String(relacion.id_responsable)
                )

                if (actualizada?.llevado) {
                    setMensaje(`${relacion.nombre} marcó "${item.nombre}" como ${nombreEtapa}.`)
                }
            } else if (itemActualizado.etapa_2) {
                setMensaje(`"${item.nombre}" quedó marcado como ${nombreEtapa}.`)
            }
        })
    }, [
        encolar,
        limpiarAvisos,
        listaId,
        quitarPendiente,
        registrarPendiente,
        resolverPendiente,
        setError,
        setMensaje,
        setPlantillaCreada
    ])

    const agregarItemNuevo = useCallback(async (nuevoItem) => {
        if (!nuevoItem.nombre.trim()) {
            return { ok: false, error: 'Ingresá el nombre del ítem' }
        }

        const cantidad = Number(nuevoItem.cantidad)
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return { ok: false, error: 'La cantidad debe ser un número mayor a 0' }
        }

        const body = {
            nombre: nuevoItem.nombre,
            cantidad,
            notas: nuevoItem.notas
        }

        /* Con responsables: si se eligieron se envian; si no, se omite el campo
           para que el backend interprete «Nombre (Agus, Sofi)». */
        if (usaResponsables && nuevoItem.responsables.length > 0) {
            body.responsables = nuevoItem.responsables
        }

        /* Con etapa de carga se puede agregar directo a «Cargar» lo que ya está en casa. */
        const directoACargar = usaCarga && nuevoItem.directoACargar

        if (directoACargar) {
            body.directo_a_cargar = true
        }

        return encolar(async () => {
            const data = await agregarItem(listaId, body)

            if (!data.ok) {
                return { ok: false, error: data.message }
            }

            reemplazarLista(data.data.lista)

            if (usaResponsables) {
                await refrescarCatalogoResponsables()
            }

            if (directoACargar) {
                setTab('etapa2')
                setPlantillaCreada(null)
                setMensaje(`"${nuevoItem.nombre.trim()}" se agregó directo a «${data.data.lista.nombre_etapa_2}».`)
            }

            return { ok: true, data }
        })
    }, [
        encolar,
        listaId,
        reemplazarLista,
        refrescarCatalogoResponsables,
        setMensaje,
        setPlantillaCreada,
        setTab,
        usaCarga,
        usaResponsables
    ])

    const guardarEdicionItem = useCallback(async (item, edicionItem) => {
        limpiarAvisos()

        if (!edicionItem.nombre.trim()) {
            setError('El nombre del ítem no puede estar vacío')
            return { ok: false }
        }

        const cantidad = Number(edicionItem.cantidad)
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            setError('La cantidad debe ser un número mayor a 0')
            return { ok: false }
        }

        const body = {
            nombre: edicionItem.nombre,
            cantidad,
            notas: edicionItem.notas
        }

        if (usaResponsables) {
            body.responsables = edicionItem.responsables
        }

        return encolar(async () => {
            const data = await actualizarItem(listaId, item._id, body)

            if (!data.ok) {
                setError(data.message)
                return { ok: false, data }
            }

            reemplazarLista(data.data.lista)
            setEditandoItemId(null)
            setMensaje('Ítem actualizado correctamente.')

            if (usaResponsables) {
                await refrescarCatalogoResponsables()
            }

            return { ok: true, data }
        })
    }, [
        encolar,
        limpiarAvisos,
        listaId,
        reemplazarLista,
        refrescarCatalogoResponsables,
        setError,
        setMensaje,
        usaResponsables
    ])

    const eliminarItemDeLista = useCallback(async (item) => {
        limpiarAvisos()

        if (!window.confirm(`¿Eliminar "${item.nombre}" de la lista?`)) {
            return { ok: false }
        }

        return encolar(async () => {
            const data = await eliminarItem(listaId, item._id)

            if (!data.ok) {
                setError(data.message)
                return { ok: false, data }
            }

            reemplazarLista(data.data.lista)
            setMensaje('Ítem eliminado.')
            return { ok: true, data }
        })
    }, [encolar, limpiarAvisos, listaId, reemplazarLista, setError, setMensaje])

    return {
        editandoItemId,
        abrirEdicionItem,
        cerrarEdicionItem,
        alternarCheck,
        alternarCheckEvento,
        agregarItemNuevo,
        guardarEdicionItem,
        eliminarItemDeLista
    }
}
