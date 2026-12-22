import { useCallback, useState } from 'react'
import {
    actualizarCompartidoLista,
    compartirLista,
    quitarCompartidoLista
} from '../../../services/listaService'

/* Compartir la lista (solo creador): alta, cambio de permiso y quita de accesos. */
export default function useCompartir({
    listaId,
    reemplazarLista,
    limpiarAvisos,
    setError,
    setMensaje,
    setPlantillaCreada
}) {
    const [mostrarCompartir, setMostrarCompartir] = useState(false)
    const [errorCompartir, setErrorCompartir] = useState('')
    const [compartidoOcupadoId, setCompartidoOcupadoId] = useState(null)

    const alternarCompartir = useCallback(() => {
        setMostrarCompartir((valor) => !valor)
        setErrorCompartir('')
    }, [])

    const compartir = useCallback(async (datos) => {
        const data = await compartirLista(listaId, datos)

        if (!data.ok) return data

        reemplazarLista(data.data.lista)
        setPlantillaCreada(null)
        setMensaje(data.message)
        return data
    }, [listaId, reemplazarLista, setMensaje, setPlantillaCreada])

    const cambiarPermiso = useCallback(async (compartido, nuevoPermiso) => {
        limpiarAvisos()
        const usuarioId = compartido.fk_id_usuario?._id ?? compartido.fk_id_usuario
        const nombre = compartido.fk_id_usuario?.nombre || 'el usuario'

        setCompartidoOcupadoId(String(usuarioId))
        const data = await actualizarCompartidoLista(listaId, usuarioId, nuevoPermiso)
        setCompartidoOcupadoId(null)

        if (!data.ok) {
            setError(data.message)
            return
        }

        reemplazarLista(data.data.lista)
        setMensaje(
            nuevoPermiso === 'editar'
                ? `Ahora ${nombre} puede editar la lista y sus ítems.`
                : `Ahora ${nombre} solo puede agregar ítems nuevos.`
        )
    }, [listaId, limpiarAvisos, reemplazarLista, setError, setMensaje])

    const quitarCompartido = useCallback(async (compartido) => {
        limpiarAvisos()
        const usuarioId = compartido.fk_id_usuario?._id ?? compartido.fk_id_usuario
        const nombre = compartido.fk_id_usuario?.nombre || compartido.fk_id_usuario?.email || 'este usuario'

        if (!window.confirm(`¿Quitarle el acceso a ${nombre}? La lista dejará de aparecer en su cuenta.`)) {
            return
        }

        setCompartidoOcupadoId(String(usuarioId))
        const data = await quitarCompartidoLista(listaId, usuarioId)
        setCompartidoOcupadoId(null)

        if (!data.ok) {
            setError(data.message)
            return
        }

        reemplazarLista(data.data.lista)
        setMensaje(`Se quitó el acceso de ${nombre} a la lista.`)
    }, [listaId, limpiarAvisos, reemplazarLista, setError, setMensaje])

    return {
        mostrarCompartir,
        alternarCompartir,
        errorCompartir,
        setErrorCompartir,
        compartidoOcupadoId,
        compartir,
        cambiarPermiso,
        quitarCompartido
    }
}
