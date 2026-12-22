import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { useAuth } from '../../Context/AuthContext'
import {
    aceptarSugerencia,
    actualizarPlantilla,
    clonarPlantilla,
    crearSugerencia,
    eliminarPlantilla,
    obtenerPlantilla,
    obtenerSugerencias,
    rechazarSugerencia,
    retirarSugerencia
} from '../../services/plantillaService'
import { formatearFechaHora } from '../../utils/formato'
import { resolverOpcionesLista } from '../../utils/opcionesLista'
import './PlantillaDetalleScreen.css'

function itemsParaFormulario(items) {
    return (items || []).map((item) => ({
        nombre: item.nombre,
        cantidad: String(item.cantidad),
        notas: item.notas || ''
    }))
}

function actualizarItemEnFormulario(setFormulario, indice, campo, valor) {
    setFormulario((anterior) => ({
        ...anterior,
        items: anterior.items.map((item, i) => (i === indice ? { ...item, [campo]: valor } : item))
    }))
}

function quitarItemDeFormulario(setFormulario, indice) {
    setFormulario((anterior) => ({
        ...anterior,
        items: anterior.items.filter((_, i) => i !== indice)
    }))
}

function agregarItemAlFormulario(setFormulario) {
    setFormulario((anterior) => ({
        ...anterior,
        items: [...anterior.items, { nombre: '', cantidad: '1', notas: '' }]
    }))
}

/* Valida los items del formulario y los devuelve listos para enviar a la API */
function validarItemsFormulario(items) {
    const resultado = []

    for (let i = 0; i < items.length; i++) {
        const item = items[i]

        if (!item.nombre || !item.nombre.trim()) {
            return { error: `El ítem ${i + 1} necesita un nombre` }
        }

        const cantidad = Number(item.cantidad)
        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return { error: `La cantidad de "${item.nombre.trim()}" debe ser un número mayor a 0` }
        }

        resultado.push({
            nombre: item.nombre.trim(),
            cantidad,
            notas: item.notas || ''
        })
    }

    return { items: resultado }
}

const BADGE_ESTADO = {
    pendiente: 'badge-warning',
    aceptada: 'badge-success',
    rechazada: 'badge-danger'
}

export default function PlantillaDetalleScreen() {
    const { plantillaId } = useParams()
    const navigate = useNavigate()
    const { user } = useAuth()

    const [plantilla, setPlantilla] = useState(null)
    const [sugerencias, setSugerencias] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')

    const [usando, setUsando] = useState(false)

    const [editando, setEditando] = useState(false)
    const [formEdicion, setFormEdicion] = useState({
        titulo: '',
        descripcion: '',
        opciones: { cargar: false, responsables: false },
        nombre_etapa_1: 'Listo',
        nombre_etapa_2: 'Listo',
        items: []
    })
    const [errorEdicion, setErrorEdicion] = useState('')
    const [guardandoEdicion, setGuardandoEdicion] = useState(false)

    const [mostrarSugerencia, setMostrarSugerencia] = useState(false)
    const [formSugerencia, setFormSugerencia] = useState({ comentario: '', titulo: '', descripcion: '', items: [] })
    const [errorSugerencia, setErrorSugerencia] = useState('')
    const [enviandoSugerencia, setEnviandoSugerencia] = useState(false)

    const [respuestas, setRespuestas] = useState({})
    const [procesandoSugerenciaId, setProcesandoSugerenciaId] = useState(null)

    const cargarSugerencias = useCallback(async () => {
        const data = await obtenerSugerencias(plantillaId)
        if (data.ok) {
            setSugerencias(data.data.sugerencias)
        }
    }, [plantillaId])

    useEffect(() => {
        let activo = true

        async function cargarInicial() {
            const data = await obtenerPlantilla(plantillaId)

            if (!activo) return

            if (!data.ok) {
                setError(data.message)
                setCargando(false)
                return
            }

            setPlantilla(data.data.plantilla)
            setError('')

            const sugerenciasData = await obtenerSugerencias(plantillaId)

            if (!activo) return

            if (sugerenciasData.ok) {
                setSugerencias(sugerenciasData.data.sugerencias)
            }

            setCargando(false)
        }

        cargarInicial()

        return () => {
            activo = false
        }
    }, [plantillaId])

    function limpiarAvisos() {
        setError('')
        setMensaje('')
    }

    if (cargando) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <div className="empty">Cargando plantilla...</div>
                </main>
            </div>
        )
    }

    if (!plantilla) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <Link to="/plantillas" className="back-link">← Volver a plantillas</Link>
                    <div className="alert alert-error">{error || 'No se pudo cargar la plantilla'}</div>
                </main>
            </div>
        )
    }

    const idCreador = plantilla.fk_id_creador?._id ?? plantilla.fk_id_creador
    const esCreador = Boolean(user && String(idCreador) === String(user.id))
    const opciones = resolverOpcionesLista(plantilla)
    const etiquetaOpciones = opciones.cargar && opciones.responsables
        ? 'Carga + responsables'
        : opciones.cargar
            ? 'Con etapa de carga'
            : opciones.responsables
                ? 'Con responsables'
                : 'Checklist simple'
    const claseBadgeOpciones = opciones.responsables
        ? 'badge-evento'
        : opciones.cargar
            ? 'badge-primary'
            : 'badge-info'
    const sugerenciasPendientes = sugerencias.filter((sugerencia) => sugerencia.estado === 'pendiente')

    async function handleUsarPlantilla() {
        limpiarAvisos()
        setUsando(true)

        const data = await clonarPlantilla(plantillaId)
        setUsando(false)

        if (!data.ok) {
            setError(data.message)
            return
        }

        navigate(`/listas/${data.data.lista._id}`)
    }

    /* ---------- Edicion (solo creador) ---------- */

    function iniciarEdicion() {
        limpiarAvisos()
        setFormEdicion({
            titulo: plantilla.titulo,
            descripcion: plantilla.descripcion || '',
            opciones: resolverOpcionesLista(plantilla),
            nombre_etapa_1: plantilla.nombre_etapa_1 || 'Listo',
            nombre_etapa_2: plantilla.nombre_etapa_2 || 'Listo',
            items: itemsParaFormulario(plantilla.items)
        })
        setErrorEdicion('')
        setEditando(true)
    }

    function toggleOpcionEdicion(campo) {
        setFormEdicion((actual) => {
            const opciones = { ...actual.opciones, [campo]: !actual.opciones[campo] }
            let nombre_etapa_2 = actual.nombre_etapa_2

            if (campo === 'cargar') {
                if (opciones.cargar && actual.nombre_etapa_1 === actual.nombre_etapa_2) {
                    nombre_etapa_2 = 'Cargado'
                } else if (!opciones.cargar && actual.nombre_etapa_2 === 'Cargado') {
                    nombre_etapa_2 = 'Listo'
                }
            }

            return { ...actual, opciones, nombre_etapa_2 }
        })
    }

    async function handleGuardarEdicion(event) {
        event.preventDefault()
        setErrorEdicion('')

        if (!formEdicion.titulo.trim()) {
            setErrorEdicion('El título no puede estar vacío')
            return
        }

        if (!formEdicion.nombre_etapa_2.trim()) {
            setErrorEdicion('El nombre del estado final no puede estar vacío')
            return
        }

        if (formEdicion.opciones.cargar && !formEdicion.nombre_etapa_1.trim()) {
            setErrorEdicion('El nombre de la etapa previa no puede estar vacío')
            return
        }

        const { items, error: errorItems } = validarItemsFormulario(formEdicion.items)

        if (errorItems) {
            setErrorEdicion(errorItems)
            return
        }

        const datos = {
            titulo: formEdicion.titulo,
            descripcion: formEdicion.descripcion,
            opciones: formEdicion.opciones,
            nombre_etapa_2: formEdicion.nombre_etapa_2,
            items
        }

        if (formEdicion.opciones.cargar) {
            datos.nombre_etapa_1 = formEdicion.nombre_etapa_1
        }

        setGuardandoEdicion(true)
        const data = await actualizarPlantilla(plantillaId, datos)
        setGuardandoEdicion(false)

        if (!data.ok) {
            setErrorEdicion(data.message)
            return
        }

        setPlantilla(data.data.plantilla)
        setEditando(false)
        setMensaje('Plantilla actualizada correctamente.')
    }

    async function handleEliminarPlantilla() {
        limpiarAvisos()

        if (!window.confirm(`¿Eliminar la plantilla "${plantilla.titulo}"? También se eliminarán sus sugerencias.`)) {
            return
        }

        const data = await eliminarPlantilla(plantillaId)

        if (!data.ok) {
            setError(data.message)
            return
        }

        navigate('/plantillas')
    }

    /* ---------- Sugerencias (usuarios que no son el creador) ---------- */

    function iniciarSugerencia() {
        limpiarAvisos()
        setFormSugerencia({
            comentario: '',
            titulo: plantilla.titulo,
            descripcion: plantilla.descripcion || '',
            items: itemsParaFormulario(plantilla.items)
        })
        setErrorSugerencia('')
        setMostrarSugerencia(true)
    }

    async function handleEnviarSugerencia(event) {
        event.preventDefault()
        setErrorSugerencia('')

        const { items, error: errorItems } = validarItemsFormulario(formSugerencia.items)

        if (errorItems) {
            setErrorSugerencia(errorItems)
            return
        }

        if (!formSugerencia.titulo.trim()) {
            setErrorSugerencia('El título propuesto no puede estar vacío')
            return
        }

        const payload = {
            comentario: formSugerencia.comentario,
            items
        }

        /* Solo se envian titulo/descripcion si realmente cambian */
        if (formSugerencia.titulo.trim() !== plantilla.titulo) {
            payload.titulo = formSugerencia.titulo
        }

        if ((formSugerencia.descripcion || '').trim() !== (plantilla.descripcion || '')) {
            payload.descripcion = formSugerencia.descripcion
        }

        setEnviandoSugerencia(true)
        const data = await crearSugerencia(plantillaId, payload)
        setEnviandoSugerencia(false)

        if (!data.ok) {
            setErrorSugerencia(data.message)
            return
        }

        setMostrarSugerencia(false)
        setMensaje('Sugerencia enviada. El creador de la plantilla la va a revisar.')
        await cargarSugerencias()
    }

    async function handleResponderSugerencia(sugerencia, accion) {
        limpiarAvisos()
        setProcesandoSugerenciaId(sugerencia._id)

        const respuesta = respuestas[sugerencia._id] || ''
        const data = accion === 'aceptar'
            ? await aceptarSugerencia(plantillaId, sugerencia._id, respuesta)
            : await rechazarSugerencia(plantillaId, sugerencia._id, respuesta)

        setProcesandoSugerenciaId(null)

        if (!data.ok) {
            setError(data.message)
            return
        }

        if (accion === 'aceptar') {
            setPlantilla(data.data.plantilla)
            setMensaje('Sugerencia aceptada: los cambios se aplicaron a la plantilla.')
        } else {
            setMensaje('Sugerencia rechazada.')
        }

        setRespuestas((previas) => ({ ...previas, [sugerencia._id]: '' }))
        await cargarSugerencias()
    }

    async function handleRetirarSugerencia(sugerencia) {
        limpiarAvisos()

        if (!window.confirm('¿Retirar esta sugerencia?')) {
            return
        }

        setProcesandoSugerenciaId(sugerencia._id)
        const data = await retirarSugerencia(plantillaId, sugerencia._id)
        setProcesandoSugerenciaId(null)

        if (!data.ok) {
            setError(data.message)
            return
        }

        setMensaje('Sugerencia retirada.')
        await cargarSugerencias()
    }

    /* ---------- Render de apoyo ---------- */

    function renderEditorItems(formulario, setFormulario) {
        return (
            <div className="items-editor">
                {formulario.items.map((item, indice) => (
                    <div key={indice} className="item-edit-row">
                        <input
                            className="input input-sm"
                            placeholder="Nombre del ítem"
                            value={item.nombre}
                            onChange={(event) => actualizarItemEnFormulario(setFormulario, indice, 'nombre', event.target.value)}
                        />
                        <input
                            className="input input-sm"
                            type="number"
                            min="0.01"
                            step="any"
                            placeholder="Cant."
                            value={item.cantidad}
                            onChange={(event) => actualizarItemEnFormulario(setFormulario, indice, 'cantidad', event.target.value)}
                        />
                        <input
                            className="input input-sm input-notas"
                            placeholder="Notas (opcional)"
                            value={item.notas}
                            onChange={(event) => actualizarItemEnFormulario(setFormulario, indice, 'notas', event.target.value)}
                        />
                        <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => quitarItemDeFormulario(setFormulario, indice)}
                        >
                            Quitar
                        </button>
                    </div>
                ))}
                <div>
                    <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => agregarItemAlFormulario(setFormulario)}
                    >
                        + Agregar fila
                    </button>
                </div>
            </div>
        )
    }

    function renderSugerencia(sugerencia) {
        const propuesta = sugerencia.propuesta || {}
        const esPendiente = sugerencia.estado === 'pendiente'
        const procesando = procesandoSugerenciaId === sugerencia._id

        return (
            <div key={sugerencia._id} className="card" style={{ marginTop: 0 }}>
                <div className="row row-between" style={{ marginBottom: 8 }}>
                    <div>
                        <span className="strong">{sugerencia.fk_id_usuario?.nombre || 'Usuario'}</span>
                        <span className="muted small"> · {formatearFechaHora(sugerencia.fecha_creacion)}</span>
                    </div>
                    <span className={`badge ${BADGE_ESTADO[sugerencia.estado] || 'badge-neutral'}`}>
                        {sugerencia.estado}
                    </span>
                </div>

                {sugerencia.comentario && (
                    <p className="mb-0" style={{ marginTop: 0 }}>“{sugerencia.comentario}”</p>
                )}

                <div className="stack-sm mt-8">
                    {propuesta.titulo !== undefined && (
                        <div className="small">
                            <span className="muted">Título propuesto: </span>
                            <span className="strong">{propuesta.titulo}</span>
                        </div>
                    )}
                    {propuesta.descripcion !== undefined && (
                        <div className="small">
                            <span className="muted">Descripción propuesta: </span>
                            <span className="strong">{propuesta.descripcion || '(vacía)'}</span>
                        </div>
                    )}
                    {propuesta.items !== undefined && (
                        <div className="small">
                            <span className="muted">Ítems propuestos ({propuesta.items.length}):</span>
                            {propuesta.items.length === 0 ? (
                                <span className="strong"> (lista vacía)</span>
                            ) : (
                                <ul style={{ margin: '6px 0 0', paddingLeft: 20 }}>
                                    {propuesta.items.map((item, indice) => (
                                        <li key={indice}>
                                            {item.nombre}
                                            {item.cantidad !== 1 ? ` x${item.cantidad}` : ''}
                                            {item.notas ? ` — ${item.notas}` : ''}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>

                {sugerencia.estado !== 'pendiente' && sugerencia.respuesta && (
                    <div className="alert alert-info mt-8">Respuesta del creador: {sugerencia.respuesta}</div>
                )}

                {esCreador && esPendiente && (
                    <>
                        <div className="field mt-8">
                            <label>Respuesta (opcional)</label>
                            <input
                                className="input input-sm"
                                placeholder="Ej: ¡Buenísimo, lo agrego!"
                                value={respuestas[sugerencia._id] || ''}
                                onChange={(event) => setRespuestas((previas) => ({
                                    ...previas,
                                    [sugerencia._id]: event.target.value
                                }))}
                            />
                        </div>
                        <div className="row mt-8">
                            <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={procesando}
                                onClick={() => handleResponderSugerencia(sugerencia, 'aceptar')}
                            >
                                Aceptar y aplicar
                            </button>
                            <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={procesando}
                                onClick={() => handleResponderSugerencia(sugerencia, 'rechazar')}
                            >
                                Rechazar
                            </button>
                        </div>
                    </>
                )}

                {!esCreador && esPendiente && (
                    <div className="row mt-8">
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={procesando}
                            onClick={() => handleRetirarSugerencia(sugerencia)}
                        >
                            Retirar sugerencia
                        </button>
                    </div>
                )}
            </div>
        )
    }

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <Link to="/plantillas" className="back-link">← Volver a plantillas</Link>

                <div className="page-header">
                    <div>
                        <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                            <span className={`badge ${claseBadgeOpciones}`}>
                                {etiquetaOpciones}
                            </span>
                            {esCreador && <span className="badge badge-success">Sos el creador</span>}
                        </div>
                        <div className="title-with-info">
                            <h1 className="page-title">{plantilla.titulo}</h1>
                            {plantilla.descripcion && (
                                <InfoTooltip etiqueta="Descripción de la plantilla">
                                    {plantilla.descripcion}
                                </InfoTooltip>
                            )}
                        </div>
                        <p className="small muted" style={{ margin: '6px 0 0' }}>
                            Creada por <span className="strong">{plantilla.fk_id_creador?.nombre || 'Usuario'}</span>
                            {' · '}Usada {plantilla.veces_clonada} {plantilla.veces_clonada === 1 ? 'vez' : 'veces'}
                        </p>
                    </div>

                    <div className="row">
                        <button
                            type="button"
                            className="btn btn-primary btn-lg"
                            onClick={handleUsarPlantilla}
                            disabled={usando}
                        >
                            {usando ? 'Creando tu lista...' : 'Usar esta plantilla'}
                        </button>
                        {esCreador && !editando && (
                            <>
                                <button type="button" className="btn btn-secondary" onClick={iniciarEdicion}>
                                    Editar plantilla
                                </button>
                                <button type="button" className="btn btn-danger" onClick={handleEliminarPlantilla}>
                                    Eliminar
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {error && <div className="alert alert-error mb-12">{error}</div>}
                {mensaje && <div className="alert alert-success mb-12">{mensaje}</div>}

                <div className="alert alert-info mb-12">
                    «Usar esta plantilla» crea una lista nueva con una copia de estos ítems. Podés modificarla,
                    marcar cosas y agregar lo que quieras: la plantilla original no se toca.
                </div>

                {editando ? (
                    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleGuardarEdicion}>
                        <h2 className="card-title">Editar plantilla</h2>

                        <div className="form-grid">
                            <div className="field field-full">
                                <label htmlFor="edicion-titulo">Título</label>
                                <input
                                    className="input"
                                    id="edicion-titulo"
                                    value={formEdicion.titulo}
                                    onChange={(event) => setFormEdicion({ ...formEdicion, titulo: event.target.value })}
                                />
                            </div>
                            <div className="field field-full">
                                <label htmlFor="edicion-descripcion">Descripción</label>
                                <input
                                    className="input"
                                    id="edicion-descripcion"
                                    value={formEdicion.descripcion}
                                    onChange={(event) => setFormEdicion({ ...formEdicion, descripcion: event.target.value })}
                                />
                            </div>
                            <div className="field field-full">
                                <span className="field-label">Opciones</span>
                                <div className="row" style={{ gap: 16, flexWrap: 'wrap', marginTop: 6 }}>
                                    <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                        <input
                                            type="checkbox"
                                            checked={formEdicion.opciones.cargar}
                                            onChange={() => toggleOpcionEdicion('cargar')}
                                        />
                                        Etapa de carga previa
                                    </label>
                                    <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                        <input
                                            type="checkbox"
                                            checked={formEdicion.opciones.responsables}
                                            onChange={() => toggleOpcionEdicion('responsables')}
                                        />
                                        Responsables por ítem
                                    </label>
                                </div>
                                <span className="tiny muted">
                                    Al desactivar una opción se ocultan sus datos, pero no se borran.
                                </span>
                            </div>
                            {formEdicion.opciones.cargar && (
                                <div className="field">
                                    <label htmlFor="edicion-etapa1">Nombre de la etapa previa</label>
                                    <input
                                        className="input"
                                        id="edicion-etapa1"
                                        value={formEdicion.nombre_etapa_1}
                                        onChange={(event) => setFormEdicion({ ...formEdicion, nombre_etapa_1: event.target.value })}
                                    />
                                </div>
                            )}
                            <div className="field">
                                <label htmlFor="edicion-etapa2">
                                    {formEdicion.opciones.cargar ? 'Nombre de la etapa final' : 'Nombre del estado'}
                                </label>
                                <input
                                    className="input"
                                    id="edicion-etapa2"
                                    value={formEdicion.nombre_etapa_2}
                                    onChange={(event) => setFormEdicion({ ...formEdicion, nombre_etapa_2: event.target.value })}
                                />
                            </div>
                        </div>

                        <div className="mt-16">
                            <h3 className="section-title">Ítems</h3>
                            {renderEditorItems(formEdicion, setFormEdicion)}
                        </div>

                        {errorEdicion && <div className="alert alert-error mt-8">{errorEdicion}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={guardandoEdicion}>
                                {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setEditando(false)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="card" style={{ marginBottom: 16 }}>
                        <div className="row row-between mb-12">
                            <h2 className="card-title mb-0" style={{ margin: 0 }}>Contenido de la plantilla</h2>
                            <span className="small muted">
                                {opciones.cargar
                                    ? `Etapas al usarla: ${plantilla.nombre_etapa_1} → ${plantilla.nombre_etapa_2}`
                                    : `Checklist al usarla: ${plantilla.nombre_etapa_2}`}
                            </span>
                        </div>

                        {plantilla.items.length === 0 ? (
                            <div className="empty">Esta plantilla todavía no tiene ítems.</div>
                        ) : (
                            <div className="stack-sm">
                                {plantilla.items.map((item, indice) => (
                                    <div key={indice} className="persona-row">
                                        <div>
                                            <span className="strong">{item.nombre}</span>
                                            {item.notas && <span className="muted small"> — {item.notas}</span>}
                                        </div>
                                        <span className="badge badge-neutral">x{item.cantidad}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {!esCreador && (
                    <div className="card" style={{ marginBottom: 16 }}>
                        <div className="row row-between">
                            <div>
                                <h2 className="card-title" style={{ margin: 0 }}>¿Querés proponer cambios?</h2>
                                <p className="muted small mb-0">
                                    Podés proponer un título, una descripción o una lista de ítems distinta.
                                    El creador decide si acepta los cambios.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => (mostrarSugerencia ? setMostrarSugerencia(false) : iniciarSugerencia())}
                            >
                                {mostrarSugerencia ? 'Cancelar' : 'Sugerir cambios'}
                            </button>
                        </div>

                        {mostrarSugerencia && (
                            <form className="mt-16" onSubmit={handleEnviarSugerencia}>
                                <div className="form-grid">
                                    <div className="field field-full">
                                        <label htmlFor="sugerencia-comentario">Comentario para el creador (opcional)</label>
                                        <textarea
                                            className="textarea"
                                            id="sugerencia-comentario"
                                            placeholder="Ej: Faltaría agregar hielo y protector solar"
                                            value={formSugerencia.comentario}
                                            onChange={(event) => setFormSugerencia({ ...formSugerencia, comentario: event.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label htmlFor="sugerencia-titulo">Título propuesto</label>
                                        <input
                                            className="input"
                                            id="sugerencia-titulo"
                                            value={formSugerencia.titulo}
                                            onChange={(event) => setFormSugerencia({ ...formSugerencia, titulo: event.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label htmlFor="sugerencia-descripcion">Descripción propuesta</label>
                                        <input
                                            className="input"
                                            id="sugerencia-descripcion"
                                            value={formSugerencia.descripcion}
                                            onChange={(event) => setFormSugerencia({ ...formSugerencia, descripcion: event.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="mt-16">
                                    <h3 className="section-title">Ítems propuestos (modificá la lista a tu gusto)</h3>
                                    {renderEditorItems(formSugerencia, setFormSugerencia)}
                                </div>

                                {errorSugerencia && <div className="alert alert-error mt-8">{errorSugerencia}</div>}

                                <div className="form-actions">
                                    <button type="submit" className="btn btn-primary" disabled={enviandoSugerencia}>
                                        {enviandoSugerencia ? 'Enviando...' : 'Enviar sugerencia'}
                                    </button>
                                    <button type="button" className="btn btn-secondary" onClick={() => setMostrarSugerencia(false)}>
                                        Cancelar
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                )}

                <h2 className="card-title" style={{ marginBottom: 12 }}>
                    {esCreador
                        ? `Sugerencias recibidas (${sugerencias.length}${sugerenciasPendientes.length ? `, ${sugerenciasPendientes.length} pendiente(s)` : ''})`
                        : 'Mis sugerencias enviadas'}
                </h2>

                {sugerencias.length === 0 ? (
                    <div className="empty">
                        <strong>
                            {esCreador ? 'No hay sugerencias por ahora' : 'Todavía no enviaste sugerencias'}
                        </strong>
                        {esCreador
                            ? 'Cuando otros usuarios propongan cambios a esta plantilla, los vas a ver acá.'
                            : 'Si ves algo para mejorar en esta plantilla, usá el botón «Sugerir cambios».'}
                    </div>
                ) : (
                    <div className="stack">
                        {sugerencias.map(renderSugerencia)}
                    </div>
                )}
            </main>
        </div>
    )
}
