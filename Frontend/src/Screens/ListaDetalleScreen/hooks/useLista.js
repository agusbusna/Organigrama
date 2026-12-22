import { useCallback, useEffect, useMemo, useState } from 'react'
import {
    actualizarLista,
    cargarDeNuevoLista,
    guardarListaComoPlantilla,
    obtenerLista,
    reiniciarLista
} from '../../../services/listaService'
import { resolverOpcionesLista } from '../utils/listaDerivados'

/* Estado principal de la lista: carga inicial, avisos, lista visible con
   operaciones optimistas pendientes y acciones sobre los datos de la lista. */
export default function useLista({ listaId, setTab }) {
    const [listaBase, setListaBase] = useState(null)
    const [pendientes, setPendientes] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [guardandoPlantilla, setGuardandoPlantilla] = useState(false)
    const [plantillaCreada, setPlantillaCreada] = useState(null)

    useEffect(() => {
        let activo = true

        obtenerLista(listaId).then((data) => {
            if (!activo) return

            if (data.ok) {
                setListaBase(data.data.lista)
                setError('')
            } else {
                setError(data.message)
            }

            setCargando(false)
        })

        return () => {
            activo = false
        }
    }, [listaId])

    const limpiarAvisos = useCallback(() => {
        setError('')
        setMensaje('')
        setPlantillaCreada(null)
    }, [])

    /* Reemplaza la ultima version confirmada por el servidor. */
    const reemplazarLista = useCallback((nuevaLista) => {
        setListaBase(nuevaLista)
    }, [])

    const actualizarListaBase = useCallback((actualizador) => {
        setListaBase((anterior) => (
            typeof actualizador === 'function' ? actualizador(anterior) : actualizador
        ))
    }, [])

    const registrarPendiente = useCallback((operacion) => {
        setPendientes((actuales) => [...actuales, operacion])
    }, [])

    const quitarPendiente = useCallback((id) => {
        setPendientes((actuales) => actuales.filter((operacion) => operacion.id !== id))
    }, [])

    const resolverPendiente = useCallback((id, listaServidor) => {
        setPendientes((actuales) => actuales.filter((operacion) => operacion.id !== id))
        if (listaServidor) setListaBase(listaServidor)
    }, [])

    /* La lista visible es la confirmada por el servidor con los checks
       optimistas todavia pendientes aplicados en orden. */
    const lista = useMemo(() => {
        if (!listaBase) return null
        return pendientes.reduce((actual, operacion) => operacion.aplicar(actual), listaBase)
    }, [listaBase, pendientes])

    const itemsOcupados = useMemo(
        () => new Set(pendientes.map((operacion) => String(operacion.itemId))),
        [pendientes]
    )

    const guardarDatosLista = useCallback(async (datos) => {
        const data = await actualizarLista(listaId, datos)

        if (!data.ok) return data

        reemplazarLista(data.data.lista)
        setPlantillaCreada(null)
        setMensaje('Datos de la lista actualizados.')
        return data
    }, [listaId, reemplazarLista])

    const reiniciar = useCallback(async () => {
        if (!lista) return

        limpiarAvisos()

        const opciones = resolverOpcionesLista(lista)
        const hayDirectos = (lista.items || []).some((item) => item.directo_a_cargar)
        let textoConfirmar

        if (opciones.responsables) {
            textoConfirmar = '¿Desmarcar todos los ítems, las etapas y el llevado de cada responsable?'
        } else if (opciones.cargar) {
            textoConfirmar = '¿Reutilizar la lista? Se desmarcan los ítems y se conservan los ítems y las cantidades.'
        } else {
            textoConfirmar = '¿Reiniciar la lista? Se desmarcan todos los ítems y se conservan las cantidades.'
        }

        if (!window.confirm(textoConfirmar)) {
            return
        }

        const data = await reiniciarLista(listaId)

        if (!data.ok) {
            setError(data.message)
            return
        }

        reemplazarLista(data.data.lista)

        if (opciones.cargar) {
            setTab('etapa1')
        }

        if (opciones.responsables) {
            setMensaje('Lista reiniciada: todos los ítems y responsables quedaron sin marcar.')
        } else if (opciones.cargar) {
            setMensaje(
                hayDirectos
                    ? 'Lista reutilizada: se desmarcaron los ítems. Los de «Cargar» siguen pendientes.'
                    : 'Lista reutilizada: se desmarcaron los ítems y se conservan las cantidades.'
            )
        } else {
            setMensaje('Lista reiniciada: se desmarcaron los ítems y se conservan las cantidades.')
        }
    }, [lista, listaId, limpiarAvisos, reemplazarLista, setError, setMensaje, setTab])

    /* Desmarca solo la etapa final para volver a controlar que no quede nada al volver. */
    const cargarDeNuevo = useCallback(async () => {
        if (!lista) return

        limpiarAvisos()

        if (!window.confirm(`¿Desmarcar solo «${lista.nombre_etapa_2}»? Los ítems van a quedar pendientes de cargar de nuevo.`)) {
            return
        }

        const data = await cargarDeNuevoLista(listaId)

        if (!data.ok) {
            setError(data.message)
            return
        }

        reemplazarLista(data.data.lista)
        setTab('etapa2')
        setMensaje(`Se desmarcó «${lista.nombre_etapa_2}»: podés volver a controlar la carga.`)
    }, [lista, listaId, limpiarAvisos, reemplazarLista, setError, setMensaje, setTab])

    const guardarComoPlantilla = useCallback(async () => {
        limpiarAvisos()
        setGuardandoPlantilla(true)

        const data = await guardarListaComoPlantilla(listaId, {})
        setGuardandoPlantilla(false)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setPlantillaCreada(data.data.plantilla)
        setMensaje('Lista guardada como plantilla pública. Otros usuarios ya pueden usarla y sugerir cambios.')
    }, [listaId, limpiarAvisos, setError, setMensaje])

    return {
        lista,
        cargando,
        error,
        mensaje,
        guardandoPlantilla,
        plantillaCreada,
        itemsOcupados,
        limpiarAvisos,
        setError,
        setMensaje,
        setPlantillaCreada,
        reemplazarLista,
        actualizarListaBase,
        registrarPendiente,
        quitarPendiente,
        resolverPendiente,
        guardarDatosLista,
        reiniciar,
        cargarDeNuevo,
        guardarComoPlantilla
    }
}
