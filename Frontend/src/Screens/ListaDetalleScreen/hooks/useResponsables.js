import { useCallback, useEffect, useState } from 'react'
import {
    actualizarColorResponsable,
    crearResponsable,
    obtenerResponsables
} from '../../../services/responsableService'

/* Catalogo de responsables de listas de evento y acciones para crearlos o
   cambiarles el color. */
export default function useResponsables({
    actualizarListaBase,
    limpiarAvisos,
    setError,
    setMensaje
}) {
    const [responsablesCatalogo, setResponsablesCatalogo] = useState([])

    useEffect(() => {
        let activo = true

        obtenerResponsables().then((data) => {
            if (!activo) return

            if (data.ok) {
                setResponsablesCatalogo(data.data.responsables)
            }
        })

        return () => {
            activo = false
        }
    }, [])

    const refrescarCatalogoResponsables = useCallback(async () => {
        const data = await obtenerResponsables()

        if (data.ok) {
            setResponsablesCatalogo(data.data.responsables)
        }
    }, [])

    const handleCrearResponsable = useCallback(async (nombre) => {
        const data = await crearResponsable(nombre)

        if (data.ok) {
            const responsable = data.data.responsable
            setResponsablesCatalogo((actuales) => {
                if (actuales.some((actual) => String(actual._id) === String(responsable._id))) {
                    return actuales
                }
                return [...actuales, responsable].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }))
            })
        }

        return data
    }, [])

    const handleCambiarColorResponsable = useCallback(async (responsable, nuevoColor) => {
        limpiarAvisos()
        const responsableId = responsable._id ?? responsable.id
        const data = await actualizarColorResponsable(responsableId, nuevoColor)

        if (!data.ok) {
            setError(data.message)
            return
        }

        const actualizado = data.data.responsable

        setResponsablesCatalogo((actuales) => actuales.map((actual) =>
            String(actual._id) === String(actualizado._id)
                ? { ...actual, ...actualizado }
                : actual
        ))

        actualizarListaBase((anterior) => {
            if (!anterior) return anterior

            return {
                ...anterior,
                items: (anterior.items || []).map((item) => ({
                    ...item,
                    responsables: (item.responsables || []).map((relacion) =>
                        String(relacion.id_responsable) === String(actualizado._id)
                            ? {
                                ...relacion,
                                nombre: actualizado.nombre || relacion.nombre,
                                color: actualizado.color
                            }
                            : relacion
                    )
                }))
            }
        })

        setMensaje(`Color de ${actualizado.nombre} actualizado.`)
    }, [actualizarListaBase, limpiarAvisos, setError, setMensaje])

    return {
        responsablesCatalogo,
        refrescarCatalogoResponsables,
        handleCrearResponsable,
        handleCambiarColorResponsable
    }
}
