import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import ChecklistItem from '../../components/ChecklistItem/ChecklistItem'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import PersonaPill from '../../components/PersonaPill/PersonaPill'
import ResponsableSelector from '../../components/ResponsableSelector/ResponsableSelector'
import SelectorColor from '../../components/SelectorColor/SelectorColor'
import {
    actualizarCompartidoLista,
    actualizarItem,
    actualizarLista,
    agregarItem,
    cargarDeNuevoLista,
    checkearItem,
    checkearItemEvento,
    compartirLista,
    eliminarItem,
    guardarListaComoPlantilla,
    obtenerLista,
    quitarCompartidoLista,
    reiniciarLista
} from '../../services/listaService'
import {
    actualizarColorResponsable,
    crearResponsable,
    obtenerResponsables
} from '../../services/responsableService'
import { colorSeguro } from '../../utils/colores'
import './ListaDetalleScreen.css'

const ITEM_VACIO = { nombre: '', cantidad: '1', notas: '', responsables: [], directoACargar: false }

export default function ListaDetalleScreen() {
    const { listaId } = useParams()

    const [lista, setLista] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [tab, setTab] = useState('etapa1')
    const esEvento = lista?.tipo === 'evento'

    /* Listas de evento: catalogo de responsables reutilizables y pestaña activa */
    const [responsablesCatalogo, setResponsablesCatalogo] = useState([])
    const [tabEvento, setTabEvento] = useState('todos')

    const [nuevoItem, setNuevoItem] = useState(ITEM_VACIO)
    const [errorItem, setErrorItem] = useState('')
    const [itemOcupado, setItemOcupado] = useState(null)

    const [editandoItemId, setEditandoItemId] = useState(null)
    const [edicionItem, setEdicionItem] = useState(ITEM_VACIO)

    const [editandoLista, setEditandoLista] = useState(false)
    const [formLista, setFormLista] = useState({
        titulo: '',
        descripcion: '',
        tipo: 'compra',
        nombre_etapa_1: '',
        nombre_etapa_2: ''
    })
    const [errorLista, setErrorLista] = useState('')

    const [guardandoPlantilla, setGuardandoPlantilla] = useState(false)
    const [plantillaCreada, setPlantillaCreada] = useState(null)

    /* Compartir lista (solo creador) */
    const [mostrarCompartir, setMostrarCompartir] = useState(false)
    const [formCompartir, setFormCompartir] = useState({ email: '', permiso: 'editar' })
    const [errorCompartir, setErrorCompartir] = useState('')
    const [compartiendo, setCompartiendo] = useState(false)
    const [compartidoOcupadoId, setCompartidoOcupadoId] = useState(null)

    useEffect(() => {
        let activo = true

        obtenerLista(listaId).then((data) => {
            if (!activo) return

            if (data.ok) {
                setLista(data.data.lista)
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

    function limpiarAvisos() {
        setError('')
        setMensaje('')
    }

    /* ---------- Listas de evento: responsables ---------- */

    async function refrescarCatalogoResponsables() {
        const data = await obtenerResponsables()

        if (data.ok) {
            setResponsablesCatalogo(data.data.responsables)
        }
    }

    async function handleCrearResponsable(nombre) {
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
    }

    async function handleCambiarColorResponsable(responsable, nuevoColor) {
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

        setLista((anterior) => {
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
    }

    /* Marca o desmarca el llevado de un responsable puntual (o de un item sin asignar si relacion es null) */
    async function alternarCheckEvento(item, relacion) {
        limpiarAvisos()
        setPlantillaCreada(null)
        setItemOcupado(item._id)

        const datos = relacion ? { responsable_id: relacion.id_responsable } : {}
        const data = await checkearItemEvento(listaId, item._id, datos)
        setItemOcupado(null)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setLista(data.data.lista)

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
    }

    /* ---------- Checks de etapa 1 y etapa 2 ---------- */

    async function alternarCheck(item, etapa) {
        limpiarAvisos()
        setPlantillaCreada(null)
        setItemOcupado(item._id)

        const data = await checkearItem(listaId, item._id, etapa)
        setItemOcupado(null)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setLista(data.data.lista)

        const itemActualizado = data.data.item

        if (etapa === 1 && itemActualizado.etapa_1) {
            setMensaje(`"${item.nombre}" pasó a la etapa «${data.data.lista.nombre_etapa_2}».`)
        } else if (etapa === 2 && itemActualizado.etapa_2) {
            setMensaje(`"${item.nombre}" quedó marcado como ${data.data.lista.nombre_etapa_2.toLowerCase()}.`)
        }
    }

    /* ---------- Alta, edicion y baja de items ---------- */

    async function handleAgregarItem(event) {
        event.preventDefault()
        setErrorItem('')

        if (!nuevoItem.nombre.trim()) {
            setErrorItem('Ingresá el nombre del ítem')
            return
        }

        const cantidad = Number(nuevoItem.cantidad)
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            setErrorItem('La cantidad debe ser un número mayor a 0')
            return
        }

        const body = {
            nombre: nuevoItem.nombre,
            cantidad,
            notas: nuevoItem.notas
        }

        /* En listas de evento: si se eligieron responsables se envian;
           si no, se omite el campo para que el backend interprete «Nombre (Agus, Sofi)». */
        if (esEvento && nuevoItem.responsables.length > 0) {
            body.responsables = nuevoItem.responsables
        }

        /* En listas normales se puede agregar directo a «Cargar» lo que ya está en casa. */
        const directoACargar = !esEvento && nuevoItem.directoACargar

        if (directoACargar) {
            body.directo_a_cargar = true
        }

        const data = await agregarItem(listaId, body)

        if (!data.ok) {
            setErrorItem(data.message)
            return
        }

        setLista(data.data.lista)
        setNuevoItem(ITEM_VACIO)
        setErrorItem('')

        if (esEvento) {
            await refrescarCatalogoResponsables()
        } else if (directoACargar) {
            setTab('etapa2')
            setMensaje(`"${nuevoItem.nombre.trim()}" se agregó directo a «Cargar».`)
        }
    }

    function abrirEdicionItem(item) {
        setEditandoItemId(item._id)
        setEdicionItem({
            nombre: item.nombre,
            cantidad: String(item.cantidad),
            notas: item.notas || '',
            responsables: (item.responsables || []).map((relacion) => String(relacion.id_responsable))
        })
    }

    async function guardarEdicionItem(item) {
        limpiarAvisos()

        if (!edicionItem.nombre.trim()) {
            setError('El nombre del ítem no puede estar vacío')
            return
        }

        const cantidad = Number(edicionItem.cantidad)
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            setError('La cantidad debe ser un número mayor a 0')
            return
        }

        const body = {
            nombre: edicionItem.nombre,
            cantidad,
            notas: edicionItem.notas
        }

        if (esEvento) {
            body.responsables = edicionItem.responsables
        }

        const data = await actualizarItem(listaId, item._id, body)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setLista(data.data.lista)
        setEditandoItemId(null)
        setMensaje('Ítem actualizado correctamente.')

        if (esEvento) {
            await refrescarCatalogoResponsables()
        }
    }

    async function handleEliminarItem(item) {
        limpiarAvisos()

        if (!window.confirm(`¿Eliminar "${item.nombre}" de la lista?`)) {
            return
        }

        const data = await eliminarItem(listaId, item._id)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setLista(data.data.lista)
        setMensaje('Ítem eliminado.')
    }

    /* ---------- Datos de la lista ---------- */

    function abrirEdicionLista() {
        setFormLista({
            titulo: lista.titulo,
            descripcion: lista.descripcion || '',
            tipo: lista.tipo,
            nombre_etapa_1: lista.nombre_etapa_1,
            nombre_etapa_2: lista.nombre_etapa_2
        })
        setErrorLista('')
        setEditandoLista(true)
    }

    function handleChangeLista(event) {
        const { name, value } = event.target
        setFormLista({ ...formLista, [name]: value })
    }

    async function handleGuardarLista(event) {
        event.preventDefault()
        setErrorLista('')

        if (!formLista.titulo.trim()) {
            setErrorLista('El título no puede estar vacío')
            return
        }

        if (esEvento) {
            if (!formLista.nombre_etapa_2.trim()) {
                setErrorLista('El nombre del estado no puede estar vacío')
                return
            }
        } else if (!formLista.nombre_etapa_1.trim() || !formLista.nombre_etapa_2.trim()) {
            setErrorLista('Los nombres de las dos etapas no pueden estar vacíos')
            return
        }

        const datos = esEvento
            ? {
                titulo: formLista.titulo,
                descripcion: formLista.descripcion,
                nombre_etapa_2: formLista.nombre_etapa_2
            }
            : formLista

        const data = await actualizarLista(listaId, datos)

        if (!data.ok) {
            setErrorLista(data.message)
            return
        }

        setLista(data.data.lista)
        setEditandoLista(false)
        setMensaje('Datos de la lista actualizados.')
    }

    async function handleReiniciar() {
        limpiarAvisos()

        const hayDirectos = (lista.items || []).some((item) => item.directo_a_cargar)
        const textoConfirmar = esEvento
            ? '¿Desmarcar todos los ítems y el llevado de cada responsable?'
            : '¿Reutilizar la lista? Se desmarcan los ítems y se conservan los ítems y las cantidades.'

        if (!window.confirm(textoConfirmar)) {
            return
        }

        const data = await reiniciarLista(listaId)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setLista(data.data.lista)

        if (esEvento) {
            setMensaje('Lista reiniciada: todos los ítems y responsables quedaron sin marcar.')
        } else {
            setTab('etapa1')
            setMensaje(
                hayDirectos
                    ? 'Lista reutilizada: se desmarcaron los ítems. Los de «Cargar» siguen pendientes.'
                    : 'Lista reutilizada: se desmarcaron los ítems y se conservan las cantidades.'
            )
        }
    }

    /* Desmarca solo «Cargado» para volver a controlar que no quede nada al volver. */
    async function handleCargarDeNuevo() {
        limpiarAvisos()

        if (!window.confirm(`¿Desmarcar solo «${lista.nombre_etapa_2}»? Los ítems van a quedar pendientes de cargar de nuevo.`)) {
            return
        }

        const data = await cargarDeNuevoLista(listaId)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setLista(data.data.lista)
        setTab('etapa2')
        setMensaje(`Se desmarcó «${lista.nombre_etapa_2}»: podés volver a controlar la carga.`)
    }

    async function handleGuardarComoPlantilla() {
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
    }

    /* ---------- Compartir la lista (solo creador) ---------- */

    async function handleCompartirLista(event) {
        event.preventDefault()
        setErrorCompartir('')

        if (!formCompartir.email.trim()) {
            setErrorCompartir('Ingresá el email del usuario con quien querés compartir la lista')
            return
        }

        setCompartiendo(true)
        const data = await compartirLista(listaId, {
            email: formCompartir.email.trim(),
            permiso: formCompartir.permiso
        })
        setCompartiendo(false)

        if (!data.ok) {
            setErrorCompartir(data.message)
            return
        }

        setLista(data.data.lista)
        setFormCompartir({ email: '', permiso: formCompartir.permiso })
        setMensaje(data.message)
    }

    async function handleCambiarPermiso(compartido, nuevoPermiso) {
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

        setLista(data.data.lista)
        setMensaje(
            nuevoPermiso === 'editar'
                ? `Ahora ${nombre} puede editar la lista y sus ítems.`
                : `Ahora ${nombre} solo puede agregar ítems nuevos.`
        )
    }

    async function handleQuitarCompartido(compartido) {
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

        setLista(data.data.lista)
        setMensaje(`Se quitó el acceso de ${nombre} a la lista.`)
    }

    /* ---------- Render ---------- */

    if (cargando) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <div className="empty">Cargando lista...</div>
                </main>
            </div>
        )
    }

    if (!lista) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <Link to="/listas" className="back-link">← Volver a mis listas</Link>
                    <div className="alert alert-error">{error || 'No se pudo cargar la lista'}</div>
                </main>
            </div>
        )
    }

    const resumen = lista.resumen
    const items = lista.items || []

    /* Listas normales: dos vistas con su propio avance.
       - «Comprar» / «Preparar»: ítems que no se agregaron directo a «Cargar».
       - «Cargar»: ítems ya comprados/listos o agregados directo (ej: la carpa). */
    const vistaCompra = lista.tipo === 'compra' ? 'Comprar' : 'Preparar'
    const itemsCompra = items.filter((item) => !item.directo_a_cargar)
    const pendientesCompra = itemsCompra.filter((item) => !item.etapa_1)
    const comprados = itemsCompra.filter((item) => item.etapa_1)
    const itemsEnCarga = items.filter((item) => item.etapa_1)
    const paraCargar = itemsEnCarga.filter((item) => !item.etapa_2)
    const cargados = itemsEnCarga.filter((item) => item.etapa_2)
    const porcentajeComprar = resumen.porcentaje_comprar
        ?? (itemsCompra.length ? Math.round((comprados.length / itemsCompra.length) * 100) : 0)
    const porcentajeCarga = resumen.porcentaje_carga
        ?? (itemsEnCarga.length ? Math.round((cargados.length / itemsEnCarga.length) * 100) : 0)
    const hayMarcasLista = items.some((item) => (!item.directo_a_cargar && item.etapa_1) || item.etapa_2)

    const rol = lista.rol || 'creador'
    const esCreador = rol === 'creador'
    const puedeEditar = esCreador || rol === 'editar'
    const compartidos = lista.compartidos || []
    const creador = typeof lista.fk_id_creador === 'object' && lista.fk_id_creador !== null
        ? lista.fk_id_creador
        : null

    /* ---------- Listas de evento: grupos y pestañas por responsable ---------- */

    const responsablesPorId = new Map()

    items.forEach((item) => {
        (item.responsables || []).forEach((relacion) => {
            const clave = String(relacion.id_responsable)

            if (!responsablesPorId.has(clave)) {
                const enCatalogo = responsablesCatalogo.find(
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
    const itemsSinAsignar = items.filter((item) => (item.responsables || []).length === 0)
    const tabsEvento = [
        {
            id: 'todos',
            etiqueta: 'Todos',
            hechos: items.filter((item) => item.etapa_2).length,
            total: items.length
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
    const tabEventoActual = tabsEvento.some((opcion) => opcion.id === tabEvento) ? tabEvento : 'todos'
    const tabEventoInfo = tabsEvento.find((opcion) => opcion.id === tabEventoActual)
    const hayMarcasEvento = items.some(
        (item) => item.etapa_2 || (item.responsables || []).some((relacion) => relacion.llevado)
    )

    let entradasTabEvento

    if (tabEventoActual === 'todos') {
        entradasTabEvento = items.map((item) => ({ item, relacion: null }))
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

    /* ---------- Filas de checklist (componente compartido) ---------- */

    function renderItem(item, etapa, marcado) {
        const nombreEtapa = etapa === 1 ? lista.nombre_etapa_1 : lista.nombre_etapa_2

        return (
            <ChecklistItem
                key={item._id}
                item={item}
                marcado={marcado}
                etapa={etapa}
                nombreEtapa={nombreEtapa}
                onToggle={() => alternarCheck(item, etapa)}
                toggleDisabled={itemOcupado === item._id || !puedeEditar}
                toggleTitle={!puedeEditar ? 'Tu permiso es solo para agregar ítems' : undefined}
                puedeEditar={puedeEditar}
                editando={puedeEditar && editandoItemId === item._id}
                edicionItem={edicionItem}
                onChangeEdicion={setEdicionItem}
                onGuardarEdicion={() => guardarEdicionItem(item)}
                onCancelarEdicion={() => setEditandoItemId(null)}
                onEditar={() => abrirEdicionItem(item)}
                onEliminar={() => handleEliminarItem(item)}
            />
        )
    }

    function renderBadgesResponsables(item) {
        if ((item.responsables || []).length === 0) {
            return (
                <div className="resp-badges">
                    <span className="badge badge-neutral">Sin asignar</span>
                </div>
            )
        }

        return (
            <div className="resp-badges">
                {item.responsables.map((relacion, indice) => {
                    const enCatalogo = responsablesCatalogo.find(
                        (responsable) => String(responsable._id) === String(relacion.id_responsable)
                    )

                    return (
                        <PersonaPill
                            key={relacion._id || relacion.id_responsable}
                            nombre={relacion.nombre}
                            color={relacion.color || enCatalogo?.color}
                            indice={indice}
                            activa={relacion.llevado}
                            disabled={itemOcupado === item._id || !puedeEditar}
                            title={
                                !puedeEditar
                                    ? 'Tu permiso es solo para agregar ítems'
                                    : relacion.llevado
                                        ? `Desmarcar a ${relacion.nombre}`
                                        : `Marcar a ${relacion.nombre} como ${lista.nombre_etapa_2.toLowerCase()}`
                            }
                            onClick={() => alternarCheckEvento(item, relacion)}
                            aria-pressed={relacion.llevado}
                        >
                            {relacion.llevado ? '✓ ' : ''}{relacion.nombre}
                        </PersonaPill>
                    )
                })}
            </div>
        )
    }

    /* relacionActiva: asignacion item-responsable de la pestaña actual (null en "Todos" y "Sin asignar").
       En "Todos", si el ítem tiene un solo responsable, el tilde principal marca a esa persona;
       si tiene varios, el tilde principal queda bloqueado y se usan los botones de cada responsable. */
    function renderItemEvento(item, relacionActiva) {
        const responsablesItem = item.responsables || []
        const responsableUnico = !relacionActiva && responsablesItem.length === 1 ? responsablesItem[0] : null
        const relacionEfectiva = relacionActiva || responsableUnico
        const marcado = relacionEfectiva ? relacionEfectiva.llevado : Boolean(item.etapa_2)
        const checkBloqueadoSinRelacion = !relacionActiva && responsablesItem.length > 1
        const editando = puedeEditar && editandoItemId === item._id

        let toggleTitle

        if (!puedeEditar) {
            toggleTitle = 'Tu permiso es solo para agregar ítems'
        } else if (checkBloqueadoSinRelacion) {
            toggleTitle = 'Usá los botones de cada responsable para marcar este ítem'
        }

        const editorExtra = editando ? (
            <div className="field field-full" style={{ marginTop: 10 }}>
                <label>Responsables (opcional)</label>
                <ResponsableSelector
                    disponibles={responsablesCatalogo}
                    seleccionados={edicionItem.responsables}
                    onChange={(ids) => setEdicionItem((actual) => ({ ...actual, responsables: ids }))}
                    onCrear={handleCrearResponsable}
                    onCambiarColor={handleCambiarColorResponsable}
                    disabled={!puedeEditar}
                />
            </div>
        ) : null

        return (
            <ChecklistItem
                key={item._id}
                item={item}
                marcado={marcado}
                etapa={2}
                nombreEtapa={lista.nombre_etapa_2}
                fecha={null}
                mostrarCantidad={Number(item.cantidad) !== 1}
                onToggle={() => alternarCheckEvento(item, relacionEfectiva)}
                toggleDisabled={itemOcupado === item._id || !puedeEditar || checkBloqueadoSinRelacion}
                toggleTitle={toggleTitle}
                puedeEditar={puedeEditar}
                editando={editando}
                edicionItem={edicionItem}
                onChangeEdicion={setEdicionItem}
                onGuardarEdicion={() => guardarEdicionItem(item)}
                onCancelarEdicion={() => setEditandoItemId(null)}
                onEditar={() => abrirEdicionItem(item)}
                onEliminar={() => handleEliminarItem(item)}
                editorExtra={editorExtra}
            >
                {renderBadgesResponsables(item)}
            </ChecklistItem>
        )
    }

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <Link to="/listas" className="back-link">← Volver a mis listas</Link>

                <div className="page-header">
                    <div>
                        <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                            <span className={`badge ${lista.tipo === 'compra' ? 'badge-primary' : lista.tipo === 'evento' ? 'badge-evento' : 'badge-info'}`}>
                                {lista.tipo === 'compra'
                                    ? 'Lista de compra'
                                    : lista.tipo === 'evento'
                                        ? 'Lista de evento con responsables'
                                        : 'Lista general'}
                            </span>
                            {!esCreador && <span className="badge badge-warning">Compartida conmigo</span>}
                            {!esCreador && (
                                <span className={`badge ${rol === 'editar' ? 'badge-success' : 'badge-neutral'}`}>
                                    {rol === 'editar' ? 'Permiso: puede editar' : 'Permiso: solo agregar'}
                                </span>
                            )}
                            {esCreador && compartidos.length > 0 && (
                                <span className="badge badge-info">Compartida con {compartidos.length} persona(s)</span>
                            )}
                            {resumen.completada && <span className="badge badge-success">Completada</span>}
                            {lista.fk_id_plantilla_origen && <span className="badge badge-neutral">Creada desde plantilla</span>}
                        </div>
                        <div className="title-with-info">
                            <h1 className="page-title">{lista.titulo}</h1>
                            {lista.descripcion && (
                                <InfoTooltip etiqueta="Descripción de la lista">
                                    {lista.descripcion}
                                </InfoTooltip>
                            )}
                        </div>
                        {!esCreador && (
                            <p className="small muted" style={{ margin: '4px 0 0' }}>
                                Creada por <span className="strong">{creador?.nombre || 'otro usuario'}</span>
                                {creador?.email ? ` (${creador.email})` : ''}
                            </p>
                        )}
                    </div>

                    <div className="row">
                        {esCreador && (
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => {
                                    setMostrarCompartir((valor) => !valor)
                                    setErrorCompartir('')
                                }}
                            >
                                {mostrarCompartir ? 'Ocultar compartir' : `Compartir${compartidos.length ? ` (${compartidos.length})` : ''}`}
                            </button>
                        )}
                        {puedeEditar && (
                            <button type="button" className="btn btn-secondary" onClick={abrirEdicionLista}>
                                Editar lista
                            </button>
                        )}
                        {puedeEditar && (
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={handleReiniciar}
                                disabled={esEvento ? !hayMarcasEvento : !hayMarcasLista}
                                title={esEvento
                                    ? 'Desmarca todos los ítems y el llevado de cada responsable'
                                    : 'Desmarca todo y conserva los ítems y las cantidades'}
                            >
                                {esEvento ? 'Reiniciar checks' : 'Reutilizar'}
                            </button>
                        )}
                        {!esEvento && puedeEditar && (
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={handleCargarDeNuevo}
                                disabled={cargados.length === 0}
                                title={`Desmarca solo «${lista.nombre_etapa_2}» para volver a controlar la carga`}
                            >
                                Cargar de nuevo
                            </button>
                        )}
                        {esCreador && !esEvento && (
                            <button
                                type="button"
                                className="btn btn-primary"
                                onClick={handleGuardarComoPlantilla}
                                disabled={guardandoPlantilla}
                            >
                                {guardandoPlantilla ? 'Guardando...' : 'Guardar como plantilla'}
                            </button>
                        )}
                    </div>
                </div>

                {error && <div className="alert alert-error mb-12">{error}</div>}

                {mensaje && (
                    <div className="alert alert-success mb-12">
                        {mensaje}{' '}
                        {plantillaCreada && (
                            <Link to={`/plantillas/${plantillaCreada._id}`} className="strong">
                                Ver plantilla →
                            </Link>
                        )}
                    </div>
                )}

                {!puedeEditar && (
                    <div className="alert alert-info mb-12">
                        Tenés permiso para <span className="strong">agregar ítems nuevos</span> a esta lista.
                        No podés editar ni eliminar los ítems existentes, marcar checks ni cambiar los datos de la lista.
                    </div>
                )}

                {esCreador && mostrarCompartir && (
                    <div className="card" style={{ marginBottom: 16 }}>
                        <h2 className="card-title">Compartir lista</h2>
                        <p className="muted small" style={{ marginTop: 0 }}>
                            Compartila con otro usuario registrado. «Puede editar» le permite modificar los datos de la lista,
                            agregar, editar y eliminar ítems y marcar checks. «Solo agregar» le permite únicamente sumar ítems nuevos.
                            Solo vos, como creador, podés compartirla, quitar accesos, eliminarla o publicarla como plantilla.
                        </p>

                        <form onSubmit={handleCompartirLista}>
                            <div className="form-grid">
                                <div className="field">
                                    <label htmlFor="compartir-email">Email del usuario</label>
                                    <input
                                        className="input"
                                        id="compartir-email"
                                        type="email"
                                        placeholder="Ej: juan@mail.com"
                                        value={formCompartir.email}
                                        onChange={(event) => setFormCompartir({ ...formCompartir, email: event.target.value })}
                                    />
                                </div>
                                <div className="field">
                                    <label htmlFor="compartir-permiso">Permiso</label>
                                    <select
                                        className="select"
                                        id="compartir-permiso"
                                        value={formCompartir.permiso}
                                        onChange={(event) => setFormCompartir({ ...formCompartir, permiso: event.target.value })}
                                    >
                                        <option value="editar">Puede editar (lista, ítems y checks)</option>
                                        <option value="agregar">Solo agregar ítems</option>
                                    </select>
                                </div>
                                <div className="field">
                                    <button type="submit" className="btn btn-primary" disabled={compartiendo}>
                                        {compartiendo ? 'Compartiendo...' : 'Compartir'}
                                    </button>
                                </div>
                            </div>
                            {errorCompartir && <div className="alert alert-error mt-8">{errorCompartir}</div>}
                        </form>

                        <hr className="divider" />

                        <h3 className="section-title">Compartida con ({compartidos.length})</h3>
                        {compartidos.length === 0 ? (
                            <p className="small muted mb-0">Todavía no compartiste esta lista con nadie.</p>
                        ) : (
                            <div className="stack-sm">
                                {compartidos.map((compartido) => {
                                    const usuario = compartido.fk_id_usuario || {}
                                    const usuarioId = usuario._id ?? compartido.fk_id_usuario
                                    const ocupado = compartidoOcupadoId === String(usuarioId)

                                    return (
                                        <div key={String(usuarioId)} className="persona-row">
                                            <div className="row" style={{ gap: 10, minWidth: 0 }}>
                                                <div className="avatar">
                                                    {(usuario.nombre || usuario.email || '?').trim().charAt(0).toUpperCase()}
                                                </div>
                                                <div style={{ minWidth: 0 }}>
                                                    <div className="strong">{usuario.nombre || 'Usuario'}</div>
                                                    {usuario.email && <div className="small muted">{usuario.email}</div>}
                                                </div>
                                            </div>
                                            <div className="row">
                                                <select
                                                    className="select input-sm"
                                                    style={{ width: 'auto' }}
                                                    value={compartido.permiso}
                                                    disabled={ocupado}
                                                    onChange={(event) => handleCambiarPermiso(compartido, event.target.value)}
                                                    aria-label={`Permiso de ${usuario.nombre || 'usuario'}`}
                                                >
                                                    <option value="editar">Puede editar</option>
                                                    <option value="agregar">Solo agregar</option>
                                                </select>
                                                <button
                                                    type="button"
                                                    className="btn btn-danger btn-sm"
                                                    disabled={ocupado}
                                                    onClick={() => handleQuitarCompartido(compartido)}
                                                >
                                                    Quitar acceso
                                                </button>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )}

                <div className="card mb-12" style={{ marginBottom: 16 }}>
                    {esEvento ? (
                        <div className="progress-group">
                            <div className="progress-label">
                                <span>{lista.nombre_etapa_2} · checklist</span>
                                <span>{resumen.etapa_2_completos}/{resumen.total_items}</span>
                            </div>
                            <div className="progress">
                                <div className="progress-bar" style={{ width: `${resumen.porcentaje_etapa_2}%` }}></div>
                            </div>
                            <p className="small muted" style={{ margin: '8px 0 0' }}>
                                El ítem se considera completo cuando todos sus responsables lo marcan. Los ítems sin responsable se marcan directamente.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-2">
                            <div className="progress-group">
                                <div className="progress-label">
                                    <span>{lista.nombre_etapa_1}</span>
                                    <span>{comprados.length}/{itemsCompra.length}</span>
                                </div>
                                <div className="progress">
                                    <div className="progress-bar success" style={{ width: `${porcentajeComprar}%` }}></div>
                                </div>
                                <p className="small muted" style={{ margin: '6px 0 0' }}>
                                    Vista «{vistaCompra}»
                                </p>
                            </div>
                            <div className="progress-group">
                                <div className="progress-label">
                                    <span>{lista.nombre_etapa_2}</span>
                                    <span>{cargados.length}/{itemsEnCarga.length}</span>
                                </div>
                                <div className="progress">
                                    <div className="progress-bar" style={{ width: `${porcentajeCarga}%` }}></div>
                                </div>
                                <p className="small muted" style={{ margin: '6px 0 0' }}>
                                    Vista «Cargar»
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {editandoLista && puedeEditar && (
                    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleGuardarLista}>
                        <h2 className="card-title">Editar datos de la lista</h2>
                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="lista-titulo">Título</label>
                                <input
                                    className="input"
                                    id="lista-titulo"
                                    name="titulo"
                                    value={formLista.titulo}
                                    onChange={handleChangeLista}
                                />
                            </div>
                            {!esEvento && (
                                <>
                                    <div className="field">
                                        <label htmlFor="lista-tipo">Tipo</label>
                                        <select
                                            className="select"
                                            id="lista-tipo"
                                            name="tipo"
                                            value={formLista.tipo}
                                            onChange={handleChangeLista}
                                        >
                                            <option value="compra">Compra</option>
                                            <option value="general">General</option>
                                        </select>
                                    </div>
                                    <div className="field">
                                        <label htmlFor="etapa1">Nombre de la etapa 1</label>
                                        <input
                                            className="input"
                                            id="etapa1"
                                            name="nombre_etapa_1"
                                            value={formLista.nombre_etapa_1}
                                            onChange={handleChangeLista}
                                        />
                                    </div>
                                </>
                            )}
                            <div className="field">
                                <label htmlFor="etapa2">
                                    {esEvento ? 'Nombre del estado del checklist' : 'Nombre de la etapa 2'}
                                </label>
                                <input
                                    className="input"
                                    id="etapa2"
                                    name="nombre_etapa_2"
                                    value={formLista.nombre_etapa_2}
                                    onChange={handleChangeLista}
                                />
                            </div>
                            <div className="field field-full">
                                <label htmlFor="lista-descripcion">Descripción</label>
                                <input
                                    className="input"
                                    id="lista-descripcion"
                                    name="descripcion"
                                    value={formLista.descripcion}
                                    onChange={handleChangeLista}
                                />
                            </div>
                        </div>

                        {errorLista && <div className="alert alert-error mt-8">{errorLista}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary">Guardar cambios</button>
                            <button type="button" className="btn btn-secondary" onClick={() => setEditandoLista(false)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                <form className="card" style={{ marginBottom: 16 }} onSubmit={handleAgregarItem}>
                    <h2 className="card-title">Agregar ítem</h2>
                    {esEvento && (
                        <p className="muted small" style={{ marginTop: 0 }}>
                            Asigná responsables al instante escribiéndolos entre paréntesis
                            (<span className="strong">Licuadora (Agus)</span> o <span className="strong">Sábanas (Agus, Sofi)</span>)
                            o elegilos/creá uno nuevo abajo. Si elegís abajo, se usan los seleccionados.
                            Sin responsables, el ítem queda en «Sin asignar».
                        </p>
                    )}
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="item-nombre">{esEvento ? 'Ítem' : 'Nombre'}</label>
                            <input
                                className="input"
                                id="item-nombre"
                                placeholder={esEvento ? 'Ej: Sábanas (Agus, Sofi)' : 'Ej: Leche'}
                                value={nuevoItem.nombre}
                                onChange={(event) => setNuevoItem({ ...nuevoItem, nombre: event.target.value })}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="item-cantidad">Cantidad</label>
                            <input
                                className="input"
                                id="item-cantidad"
                                type="number"
                                min="0.01"
                                step="any"
                                value={nuevoItem.cantidad}
                                onChange={(event) => setNuevoItem({ ...nuevoItem, cantidad: event.target.value })}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="item-notas">Notas (opcional)</label>
                            <input
                                className="input"
                                id="item-notas"
                                placeholder="Ej: deslactosada"
                                value={nuevoItem.notas}
                                onChange={(event) => setNuevoItem({ ...nuevoItem, notas: event.target.value })}
                            />
                        </div>
                        {!esEvento && (
                            <div className="field field-full">
                                <label className="check-option" htmlFor="item-directo-cargar">
                                    <input
                                        id="item-directo-cargar"
                                        type="checkbox"
                                        checked={nuevoItem.directoACargar}
                                        onChange={(event) => setNuevoItem({ ...nuevoItem, directoACargar: event.target.checked })}
                                    />
                                    Ya lo tengo en casa: agregarlo directo a «Cargar»
                                </label>
                                <p className="small muted" style={{ margin: 0 }}>
                                    Para lo que no hay que comprar ni preparar (ej: la carpa). Queda pendiente en «Cargar» sin pasar por «{vistaCompra}».
                                </p>
                            </div>
                        )}
                        {esEvento && (
                            <div className="field field-full">
                                <label>Responsables (opcional)</label>
                                <ResponsableSelector
                                    disponibles={responsablesCatalogo}
                                    seleccionados={nuevoItem.responsables}
                                    onChange={(ids) => setNuevoItem((actual) => ({ ...actual, responsables: ids }))}
                                    onCrear={handleCrearResponsable}
                                    onCambiarColor={handleCambiarColorResponsable}
                                />
                            </div>
                        )}
                        <div className="field">
                            <button type="submit" className="btn btn-primary">
                                {!esEvento && nuevoItem.directoACargar ? '+ Agregar a Cargar' : '+ Agregar ítem'}
                            </button>
                        </div>
                    </div>
                    {errorItem && <div className="alert alert-error mt-8">{errorItem}</div>}
                </form>

                {esEvento ? (
                    <>
                        {gruposResponsables.length > 0 && (
                            <div className="resp-color-strip">
                                <span className="small muted">Color de responsables:</span>
                                <div className="resp-color-strip-items">
                                    {gruposResponsables.map((grupo) => (
                                        <span key={grupo.id} className="resp-color-item">
                                            <PersonaPill nombre={grupo.nombre} color={grupo.color} />
                                            <SelectorColor
                                                color={grupo.color}
                                                onChange={(color) => handleCambiarColorResponsable(grupo, color)}
                                                titulo={`Elegir color de ${grupo.nombre}`}
                                            />
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="tabs" role="tablist" aria-label="Responsables">
                            {tabsEvento.map((opcion) => {
                                const esTabResponsable = opcion.id.startsWith('resp:')
                                const colorTab = opcion.color ? colorSeguro(opcion.color) : null
                                const activa = tabEventoActual === opcion.id

                                return (
                                    <button
                                        key={opcion.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={activa}
                                        className={`tab${esTabResponsable ? ' tab-responsable' : ''}${activa ? ' active' : ''}`}
                                        style={colorTab && activa
                                            ? { color: colorTab, borderBottomColor: colorTab }
                                            : undefined}
                                        onClick={() => setTabEvento(opcion.id)}
                                    >
                                        {esTabResponsable && colorTab && (
                                            <span
                                                className="persona-dot"
                                                style={{ background: colorTab }}
                                                aria-hidden="true"
                                            ></span>
                                        )}
                                        {opcion.etiqueta}
                                        <span className="tab-count">{opcion.hechos}/{opcion.total}</span>
                                    </button>
                                )
                            })}
                        </div>

                        <div className="card">
                            <div className="stack">
                                {items.length === 0 && (
                                    <div className="empty">
                                        <strong>La lista está vacía</strong>
                                        Agregá tu primer ítem con el formulario de arriba. Podés escribir «Licuadora (Agus)» para asignar responsables al instante.
                                    </div>
                                )}

                                {tabEventoCompleta && (
                                    <div className="alert alert-success">
                                        {tabEventoActual === 'todos'
                                            ? `¡Todo listo! No quedan ítems pendientes en «${lista.nombre_etapa_2}».`
                                            : tabEventoActual === 'sin-asignar'
                                                ? 'Todos los ítems sin asignar están marcados.'
                                                : `¡${tabEventoInfo?.etiqueta} ya marcó todos sus ítems!`}
                                    </div>
                                )}

                                {entradasPendientes.length > 0 && (
                                    <div>
                                        <h3 className="section-title">Pendientes ({entradasPendientes.length})</h3>
                                        <div className="check-list">
                                            {entradasPendientes.map(({ item, relacion }) => renderItemEvento(item, relacion))}
                                        </div>
                                    </div>
                                )}

                                {entradasListas.length > 0 && (
                                    <div>
                                        <h3 className="section-title">{lista.nombre_etapa_2} ({entradasListas.length})</h3>
                                        <div className="check-list">
                                            {entradasListas.map(({ item, relacion }) => renderItemEvento(item, relacion))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="tabs">
                            <button
                                type="button"
                                className={`tab ${tab === 'etapa1' ? 'active' : ''}`}
                                onClick={() => setTab('etapa1')}
                            >
                                {vistaCompra}
                                <span className="tab-count">{comprados.length}/{itemsCompra.length}</span>
                            </button>
                            <button
                                type="button"
                                className={`tab ${tab === 'etapa2' ? 'active' : ''}`}
                                onClick={() => setTab('etapa2')}
                            >
                                Cargar
                                <span className="tab-count">{cargados.length}/{itemsEnCarga.length}</span>
                            </button>
                        </div>

                        <div className="card">
                            {tab === 'etapa1' && (
                                <div className="stack">

                                    {itemsCompra.length === 0 && (
                                        <div className="empty">
                                            {items.length === 0 ? (
                                                <>
                                                    <strong>La lista está vacía</strong>
                                                    Agregá tu primer ítem con el formulario de arriba.
                                                </>
                                            ) : (
                                                <>
                                                    <strong>No hay ítems en «{vistaCompra}»</strong>
                                                    Todos los ítems se agregaron directo a «Cargar». Podés sumar ítems nuevos con el formulario de arriba.
                                                </>
                                            )}
                                        </div>
                                    )}

                                    {pendientesCompra.length > 0 && (
                                        <div>
                                            <h3 className="section-title">Pendientes ({pendientesCompra.length})</h3>
                                            <div className="check-list">
                                                {pendientesCompra.map((item) => renderItem(item, 1, false))}
                                            </div>
                                        </div>
                                    )}

                                    {comprados.length > 0 && (
                                        <div>
                                            <h3 className="section-title">{lista.nombre_etapa_1} ({comprados.length})</h3>
                                            <div className="check-list">
                                                {comprados.map((item) => renderItem(item, 1, true))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {tab === 'etapa2' && (
                                <div className="stack">

                                    {itemsEnCarga.length === 0 && (
                                        <div className="empty">
                                            <strong>Todavía no hay ítems para cargar</strong>
                                            Marcá ítems como «{lista.nombre_etapa_1}» en «{vistaCompra}» o agregá directo a «Cargar» lo que ya tenés en casa.
                                        </div>
                                    )}

                                    {itemsEnCarga.length > 0 && paraCargar.length === 0 && (
                                        pendientesCompra.length > 0 ? (
                                            <div className="alert alert-info">
                                                Los ítems de «Cargar» están completos. Quedan {pendientesCompra.length} ítem(s) pendientes en «{vistaCompra}».
                                            </div>
                                        ) : (
                                            <div className="alert alert-success">
                                                ¡Todo listo! No queda nada pendiente de cargar.
                                            </div>
                                        )
                                    )}

                                    {paraCargar.length > 0 && (
                                        <div>
                                            <h3 className="section-title">Para cargar ({paraCargar.length})</h3>
                                            <div className="check-list">
                                                {paraCargar.map((item) => renderItem(item, 2, false))}
                                            </div>
                                        </div>
                                    )}

                                    {cargados.length > 0 && (
                                        <div>
                                            <h3 className="section-title">{lista.nombre_etapa_2} ({cargados.length})</h3>
                                            <div className="check-list">
                                                {cargados.map((item) => renderItem(item, 2, true))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>
        </div>
    )
}
