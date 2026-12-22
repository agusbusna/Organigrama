import { useCallback, useEffect, useState } from 'react'
import PersonaPill from '../PersonaPill/PersonaPill'
import {
    agregarItemsListaEspacio,
    actualizarListaEspacio,
    checkItemListaEspacio,
    crearListaEspacio,
    eliminarItemListaEspacio,
    eliminarListaEspacio,
    obtenerListasEspacio,
    actualizarItemListaEspacio,
    vincularListaAEspacio
} from '../../services/espacioService'
import { guardarListaComoPlantilla, obtenerListas } from '../../services/listaService'
import { resolverOpcionesLista } from '../../utils/opcionesLista'
import './EspacioListasTab.css'

function crearFormListaInicial() {
    return {
        titulo: '',
        descripcion: '',
        opciones: { cargar: false, responsables: false },
        nombre_etapa_1: 'Listo',
        nombre_etapa_2: 'Listo',
        items_texto: ''
    }
}

export default function EspacioListasTab({
    espacioId,
    participantes = [],
    miParticipanteId,
    esOrganizador = false,
    esInvitado = false,
    onCargarComoGasto,
    onCambioResumen
}) {
    const [listas, setListas] = useState([])
    const [listaActivaId, setListaActivaId] = useState('')
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')

    /* Filtros de items */
    const [soloLoMio, setSoloLoMio] = useState(false)
    const [soloPendientes, setSoloPendientes] = useState(false)

    /* Form nueva lista */
    const [mostrarCrear, setMostrarCrear] = useState(false)
    const [formLista, setFormLista] = useState(crearFormListaInicial)
    const [creando, setCreando] = useState(false)

    /* Edicion de la lista activa */
    const [editandoLista, setEditandoLista] = useState(false)
    const [formEditar, setFormEditar] = useState({
        titulo: '',
        descripcion: '',
        opciones: { cargar: false, responsables: false },
        nombre_etapa_1: 'Listo',
        nombre_etapa_2: 'Listo'
    })
    const [guardandoEdicion, setGuardandoEdicion] = useState(false)

    /* Carga rapida de items */
    const [itemRapido, setItemRapido] = useState('')
    const [cantidadRapida, setCantidadRapida] = useState('')
    const [respRapidos, setRespRapidos] = useState([])
    const [directoRapido, setDirectoRapido] = useState(false)
    const [mostrarLote, setMostrarLote] = useState(false)
    const [textoLote, setTextoLote] = useState('')

    /* Importar lista suelta */
    const [mostrarImportar, setMostrarImportar] = useState(false)
    const [listasSueltas, setListasSueltas] = useState([])

    const cargar = useCallback(async () => {
        const res = await obtenerListasEspacio(espacioId)
        if (res.ok) {
            const nuevas = res.data.listas || []
            setListas(nuevas)
            setListaActivaId((prev) => (prev && nuevas.some((l) => l._id === prev) ? prev : (nuevas[0]?._id || '')))
            setError('')
        } else {
            setError(res.message)
        }
        setCargando(false)
    }, [espacioId])

    useEffect(() => {
        let activo = true
        obtenerListasEspacio(espacioId).then((res) => {
            if (!activo) return
            if (res.ok) {
                const nuevas = res.data.listas || []
                setListas(nuevas)
                setListaActivaId(nuevas[0]?._id || '')
            } else {
                setError(res.message)
            }
            setCargando(false)
        })
        return () => { activo = false }
    }, [espacioId])

    function actualizarListaEnEstado(listaActualizada) {
        setListas((prev) => prev.map((l) => (l._id === listaActualizada._id ? listaActualizada : l)))
        if (onCambioResumen) onCambioResumen()
    }

    async function handleCrearLista(event) {
        event.preventDefault()
        setError('')
        setMensaje('')

        if (!formLista.titulo.trim()) {
            setError('Escribí un título para la lista')
            return
        }

        setCreando(true)
        const res = await crearListaEspacio(espacioId, formLista)
        setCreando(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        const creada = res.data.lista
        setListas((prev) => [creada, ...prev])
        setListaActivaId(creada._id)
        setFormLista(crearFormListaInicial())
        setMostrarCrear(false)
        setMensaje(`Lista "${creada.titulo}" creada.`)
        if (onCambioResumen) onCambioResumen()
    }

    function toggleOpcionFormLista(campo) {
        setFormLista((actual) => {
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

    function toggleOpcionFormEditar(campo) {
        setFormEditar((actual) => {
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

    function abrirEdicionLista() {
        if (!listaActiva) return
        const opciones = resolverOpcionesLista(listaActiva)
        setFormEditar({
            titulo: listaActiva.titulo,
            descripcion: listaActiva.descripcion || '',
            opciones,
            nombre_etapa_1: listaActiva.nombre_etapa_1 || 'Listo',
            nombre_etapa_2: listaActiva.nombre_etapa_2 || 'Listo'
        })
        setEditandoLista(true)
        setError('')
        setMensaje('')
    }

    async function handleGuardarEdicionLista(event) {
        event.preventDefault()
        if (!listaActiva) return
        setError('')
        setMensaje('')

        if (!formEditar.titulo.trim()) {
            setError('El título no puede estar vacío')
            return
        }

        if (!formEditar.nombre_etapa_2.trim()) {
            setError('El nombre del estado final no puede estar vacío')
            return
        }

        if (formEditar.opciones.cargar && !formEditar.nombre_etapa_1.trim()) {
            setError('El nombre de la etapa previa no puede estar vacío')
            return
        }

        const datos = {
            titulo: formEditar.titulo,
            descripcion: formEditar.descripcion,
            opciones: formEditar.opciones,
            nombre_etapa_2: formEditar.nombre_etapa_2
        }

        if (formEditar.opciones.cargar) {
            datos.nombre_etapa_1 = formEditar.nombre_etapa_1
        }

        setGuardandoEdicion(true)
        const res = await actualizarListaEspacio(espacioId, listaActiva._id, datos)
        setGuardandoEdicion(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        actualizarListaEnEstado(res.data.lista)
        setEditandoLista(false)
        setMensaje('Lista actualizada correctamente.')
    }

    async function handleEliminarLista(lista) {
        if (!window.confirm(`¿Eliminar la lista "${lista.titulo}"?`)) return
        const res = await eliminarListaEspacio(espacioId, lista._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje('Lista eliminada.')
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    async function handleGuardarPlantilla(lista) {
        setError('')
        setMensaje('')
        const res = await guardarListaComoPlantilla(lista._id, {})
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje(`"${lista.titulo}" se guardó como plantilla pública.`)
    }

    async function abrirImportarSuelta() {
        setMostrarImportar(true)
        const res = await obtenerListas()
        if (res.ok) {
            const sueltas = (res.data.listas || []).filter((l) => !l.fk_id_espacio && l.es_creador)
            setListasSueltas(sueltas)
        }
    }

    async function handleVincularSuelta(listaId) {
        const res = await vincularListaAEspacio(espacioId, listaId)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMostrarImportar(false)
        setMensaje('Lista movida al espacio.')
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    async function handleAgregarRapido(event) {
        event.preventDefault()
        if (!listaActiva || !itemRapido.trim()) return
        setError('')

        const opcionesLista = resolverOpcionesLista(listaActiva)
        const body = {
            nombre: itemRapido.trim(),
            cantidad: cantidadRapida ? Number(cantidadRapida) : 1,
            cantidad_texto: cantidadRapida.trim()
        }

        if (opcionesLista.responsables && respRapidos.length > 0) {
            body.responsables = respRapidos
        }

        if (opcionesLista.cargar && directoRapido) {
            body.directo_a_cargar = true
        }

        const res = await agregarItemsListaEspacio(espacioId, listaActiva._id, body)
        if (!res.ok) {
            setError(res.message)
            return
        }

        setItemRapido('')
        setCantidadRapida('')
        setDirectoRapido(false)
        actualizarListaEnEstado(res.data.lista)
    }

    async function handleAgregarLote(event) {
        event.preventDefault()
        if (!listaActiva || !textoLote.trim()) return
        setError('')

        const body = { texto_lote: textoLote }
        const opcionesLista = resolverOpcionesLista(listaActiva)

        if (opcionesLista.cargar && directoRapido) {
            body.directo_a_cargar = true
        }

        const res = await agregarItemsListaEspacio(espacioId, listaActiva._id, body)
        if (!res.ok) {
            setError(res.message)
            return
        }

        setTextoLote('')
        setDirectoRapido(false)
        setMostrarLote(false)
        setMensaje(res.message)
        actualizarListaEnEstado(res.data.lista)
    }

    async function handleCheck(lista, item, payload) {
        setError('')
        const res = await checkItemListaEspacio(espacioId, lista._id, item._id, payload)
        if (!res.ok) {
            setError(res.message)
            return
        }
        actualizarListaEnEstado(res.data.lista)
    }

    async function handleAsignarResp(lista, item, participanteId) {
        const actuales = (item.responsables || []).map((r) => String(r.id_participante ?? r.id_responsable))
        const nuevos = actuales.includes(String(participanteId))
            ? actuales.filter((id) => id !== String(participanteId))
            : [...actuales, String(participanteId)]

        const res = await actualizarItemListaEspacio(espacioId, lista._id, item._id, {
            responsables: nuevos
        })
        if (!res.ok) {
            setError(res.message)
            return
        }
        actualizarListaEnEstado(res.data.lista)
    }

    async function handleEliminarItem(lista, item) {
        const res = await eliminarItemListaEspacio(espacioId, lista._id, item._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        actualizarListaEnEstado(res.data.lista)
    }

    function toggleRespRapido(id) {
        setRespRapidos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    const listaActiva = listas.find((l) => l._id === listaActivaId) || null
    const opcionesActivas = resolverOpcionesLista(listaActiva)
    const miIdStr = miParticipanteId ? String(miParticipanteId) : ''

    const itemsFiltrados = (listaActiva?.items || []).filter((item) => {
        if (soloPendientes && item.etapa_2) return false
        if (opcionesActivas.responsables && soloLoMio && miIdStr) {
            const esMio = (item.responsables || []).some(
                (r) => String(r.id_participante ?? r.id_responsable) === miIdStr
            )
            if (!esMio) return false
        }
        return true
    })

    if (cargando) {
        return <div className="empty">Cargando listas del espacio...</div>
    }

    return (
        <div className="stack" style={{ gap: 14 }}>
            <div className="row row-between">
                <div className="row">
                    <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setMostrarCrear((v) => !v)}
                    >
                        {mostrarCrear ? 'Cancelar' : '+ Nueva lista'}
                    </button>
                    {!esInvitado && (
                        <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={abrirImportarSuelta}
                        >
                            Traer lista suelta
                        </button>
                    )}
                </div>

                <div className="row">
                    {opcionesActivas.responsables && (
                        <button
                            type="button"
                            className={`btn btn-sm ${soloLoMio ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setSoloLoMio((v) => !v)}
                        >
                            Lo mío
                        </button>
                    )}
                    <button
                        type="button"
                        className={`btn btn-sm ${soloPendientes ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setSoloPendientes((v) => !v)}
                    >
                        Solo pendientes
                    </button>
                </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {mensaje && <div className="alert alert-success">{mensaje}</div>}

            {mostrarImportar && (
                <div className="card">
                    <div className="row row-between mb-12">
                        <h3 className="card-title mb-0">Mover una lista suelta a este espacio</h3>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMostrarImportar(false)}>Cerrar</button>
                    </div>
                    {listasSueltas.length === 0 ? (
                        <p className="muted small mb-0">No tenés listas sueltas propias para mover.</p>
                    ) : (
                        <div className="stack-sm">
                            {listasSueltas.map((l) => (
                                <div key={l._id} className="persona-row">
                                    <span className="strong small">{l.titulo}</span>
                                    <button type="button" className="btn btn-primary btn-sm" onClick={() => handleVincularSuelta(l._id)}>
                                        Mover acá
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {mostrarCrear && (
                <form className="card stack" onSubmit={handleCrearLista}>
                    <h3 className="card-title mb-0">Crear lista en el espacio</h3>
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="el-titulo">Título</label>
                            <input
                                className="input"
                                id="el-titulo"
                                placeholder="Ej: Comida, Equipo de camping, Documentos"
                                value={formLista.titulo}
                                onChange={(e) => setFormLista((p) => ({ ...p, titulo: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="el-desc">Descripción (opcional)</label>
                            <input
                                className="input"
                                id="el-desc"
                                placeholder="Nota breve"
                                value={formLista.descripcion}
                                onChange={(e) => setFormLista((p) => ({ ...p, descripcion: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="opciones-simples-grid">
                        <label className="opcion-simple-card">
                            <input
                                type="checkbox"
                                checked={formLista.opciones.cargar}
                                onChange={() => toggleOpcionFormLista('cargar')}
                            />
                            <span>
                                <strong>Etapa de carga previa</strong>
                                <span className="tiny muted" style={{ display: 'block' }}>
                                    Primero marcás una etapa previa y después confirmás la carga final.
                                </span>
                            </span>
                        </label>

                        <label className="opcion-simple-card">
                            <input
                                type="checkbox"
                                checked={formLista.opciones.responsables}
                                onChange={() => toggleOpcionFormLista('responsables')}
                            />
                            <span>
                                <strong>Responsables por ítem</strong>
                                <span className="tiny muted" style={{ display: 'block' }}>
                                    Asigná uno o varios participantes a cada ítem.
                                </span>
                            </span>
                        </label>
                    </div>

                    <div className="form-grid">
                        {formLista.opciones.cargar && (
                            <div className="field">
                                <label htmlFor="el-etapa1">Nombre de la etapa previa</label>
                                <input
                                    className="input"
                                    id="el-etapa1"
                                    value={formLista.nombre_etapa_1}
                                    onChange={(e) => setFormLista((p) => ({ ...p, nombre_etapa_1: e.target.value }))}
                                />
                            </div>
                        )}
                        <div className="field">
                            <label htmlFor="el-etapa2">
                                {formLista.opciones.cargar ? 'Nombre de la etapa final' : 'Nombre del estado'}
                            </label>
                            <input
                                className="input"
                                id="el-etapa2"
                                value={formLista.nombre_etapa_2}
                                onChange={(e) => setFormLista((p) => ({ ...p, nombre_etapa_2: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="field">
                        <label htmlFor="el-items">Ítems iniciales (uno por línea, opcional)</label>
                        <textarea
                            className="textarea"
                            id="el-items"
                            rows={3}
                            placeholder={formLista.opciones.responsables ? 'Carpa (Ana)\n2 Hielo (Beto, Caro)' : 'Leche\n2 Pan\nYerba'}
                            value={formLista.items_texto}
                            onChange={(e) => setFormLista((p) => ({ ...p, items_texto: e.target.value }))}
                        />
                    </div>

                    <div className="form-actions mt-0">
                        <button type="submit" className="btn btn-primary btn-sm" disabled={creando}>
                            {creando ? 'Creando...' : 'Crear lista'}
                        </button>
                    </div>
                </form>
            )}

            {editandoLista && listaActiva && !esInvitado && (
                <form className="card stack" onSubmit={handleGuardarEdicionLista}>
                    <div className="row row-between">
                        <h3 className="card-title mb-0">Editar lista</h3>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditandoLista(false)}>
                            Cancelar
                        </button>
                    </div>
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="editar-el-titulo">Título</label>
                            <input
                                className="input"
                                id="editar-el-titulo"
                                value={formEditar.titulo}
                                onChange={(e) => setFormEditar((p) => ({ ...p, titulo: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="editar-el-desc">Descripción (opcional)</label>
                            <input
                                className="input"
                                id="editar-el-desc"
                                value={formEditar.descripcion}
                                onChange={(e) => setFormEditar((p) => ({ ...p, descripcion: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="opciones-simples-grid">
                        <label className="opcion-simple-card">
                            <input
                                type="checkbox"
                                checked={formEditar.opciones.cargar}
                                onChange={() => toggleOpcionFormEditar('cargar')}
                            />
                            <span>
                                <strong>Etapa de carga previa</strong>
                                <span className="tiny muted" style={{ display: 'block' }}>
                                    Al desactivarla se oculta la etapa previa, pero no se borran sus datos.
                                </span>
                            </span>
                        </label>
                        <label className="opcion-simple-card">
                            <input
                                type="checkbox"
                                checked={formEditar.opciones.responsables}
                                onChange={() => toggleOpcionFormEditar('responsables')}
                            />
                            <span>
                                <strong>Responsables por ítem</strong>
                                <span className="tiny muted" style={{ display: 'block' }}>
                                    Al desactivarlos se ocultan las asignaciones, pero no se borran.
                                </span>
                            </span>
                        </label>
                    </div>
                    <div className="form-grid">
                        {formEditar.opciones.cargar && (
                            <div className="field">
                                <label htmlFor="editar-el-etapa1">Nombre de la etapa previa</label>
                                <input
                                    className="input"
                                    id="editar-el-etapa1"
                                    value={formEditar.nombre_etapa_1}
                                    onChange={(e) => setFormEditar((p) => ({ ...p, nombre_etapa_1: e.target.value }))}
                                />
                            </div>
                        )}
                        <div className="field">
                            <label htmlFor="editar-el-etapa2">
                                {formEditar.opciones.cargar ? 'Nombre de la etapa final' : 'Nombre del estado'}
                            </label>
                            <input
                                className="input"
                                id="editar-el-etapa2"
                                value={formEditar.nombre_etapa_2}
                                onChange={(e) => setFormEditar((p) => ({ ...p, nombre_etapa_2: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="form-actions mt-0">
                        <button type="submit" className="btn btn-primary btn-sm" disabled={guardandoEdicion}>
                            {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
                        </button>
                    </div>
                </form>
            )}

            {listas.length === 0 ? (
                <div className="empty">
                    <strong>Todavía no hay listas en este espacio</strong>
                    Creá la primera con «+ Nueva lista».
                </div>
            ) : (
                <>
                    <div className="espacio-listas-pills">
                        {listas.map((l) => (
                            <button
                                key={l._id}
                                type="button"
                                className={`btn btn-sm ${l._id === listaActiva?._id ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => setListaActivaId(l._id)}
                            >
                                {l.titulo} ({l.resumen?.pendientes ?? 0})
                            </button>
                        ))}
                    </div>

                    {listaActiva && (
                        <div className="card stack">
                            <div className="row row-between" style={{ alignItems: 'flex-start' }}>
                                <div>
                                    <h3 className="card-title mb-0">{listaActiva.titulo}</h3>
                                    {listaActiva.descripcion && (
                                        <p className="muted small mb-0">{listaActiva.descripcion}</p>
                                    )}
                                    <div className="row mt-8" style={{ gap: 6 }}>
                                        <span className="badge badge-neutral">
                                            {opcionesActivas.cargar ? '2 etapas' : 'Checklist directo'}
                                        </span>
                                        {opcionesActivas.responsables && (
                                            <span className="badge badge-evento">Con responsables</span>
                                        )}
                                    </div>
                                </div>
                                <div className="row" style={{ gap: 6 }}>
                                    {!esInvitado && (
                                        <button
                                            type="button"
                                            className="btn btn-secondary btn-sm"
                                            onClick={abrirEdicionLista}
                                        >
                                            Editar lista
                                        </button>
                                    )}
                                    {!esInvitado && (
                                        <button
                                            type="button"
                                            className="btn btn-secondary btn-sm"
                                            onClick={() => handleGuardarPlantilla(listaActiva)}
                                        >
                                            Guardar como plantilla
                                        </button>
                                    )}
                                    {esOrganizador && (
                                        <button
                                            type="button"
                                            className="btn btn-danger btn-sm"
                                            onClick={() => handleEliminarLista(listaActiva)}
                                        >
                                            Eliminar
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Carga rapida */}
                            <form className="carga-rapida-form" onSubmit={handleAgregarRapido}>
                                <input
                                    className="input input-sm"
                                    style={{ flex: '1 1 180px' }}
                                    placeholder="Escribí un ítem y apretá Enter..."
                                    value={itemRapido}
                                    onChange={(e) => setItemRapido(e.target.value)}
                                />
                                <input
                                    className="input input-sm"
                                    style={{ width: 90 }}
                                    placeholder="Cant."
                                    value={cantidadRapida}
                                    onChange={(e) => setCantidadRapida(e.target.value)}
                                />
                                <button type="submit" className="btn btn-primary btn-sm">+ Sumar</button>
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setMostrarLote((v) => !v)}
                                >
                                    Pegar varios
                                </button>
                            </form>

                            {opcionesActivas.cargar && (
                                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.85rem' }}>
                                    <input
                                        type="checkbox"
                                        checked={directoRapido}
                                        onChange={(e) => setDirectoRapido(e.target.checked)}
                                    />
                                    Agregar directo a «{listaActiva.nombre_etapa_2}»
                                </label>
                            )}

                            {opcionesActivas.responsables && participantes.length > 0 && (
                                <div className="row" style={{ gap: 6 }}>
                                    <span className="tiny muted">Asignar al agregar:</span>
                                    {participantes.map((p, idx) => (
                                        <PersonaPill
                                            key={p._id}
                                            nombre={p.nombre}
                                            color={p.color}
                                            indice={idx}
                                            activa={respRapidos.includes(String(p._id))}
                                            onClick={() => toggleRespRapido(String(p._id))}
                                        />
                                    ))}
                                </div>
                            )}

                            {mostrarLote && (
                                <form className="stack-sm" onSubmit={handleAgregarLote}>
                                    <textarea
                                        className="textarea"
                                        rows={4}
                                        placeholder={opcionesActivas.responsables
                                            ? 'Pegá uno por línea:\nCarpa (Ana)\n2 Bolsa de dormir (Beto, Caro)'
                                            : 'Pegá uno por línea:\nLeche\n2 Pan\nYerba'}
                                        value={textoLote}
                                        onChange={(e) => setTextoLote(e.target.value)}
                                    />
                                    <div className="row">
                                        <button type="submit" className="btn btn-primary btn-sm">Agregar todos</button>
                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMostrarLote(false)}>Cancelar</button>
                                    </div>
                                </form>
                            )}

                            {itemsFiltrados.length === 0 ? (
                                <div className="empty">
                                    {(listaActiva.items || []).length === 0 ? (
                                        <>
                                            <strong>Sin ítems todavía</strong>
                                            Escribí arriba y apretá Enter para sumar el primero.
                                        </>
                                    ) : (
                                        <>
                                            <strong>No hay ítems que coincidan con este filtro</strong>
                                            Probá desactivar «Lo mío» o «Solo pendientes».
                                        </>
                                    )}
                                </div>
                            ) : (
                                <div className="stack-sm">
                                    {itemsFiltrados.map((item) => {
                                        const resps = item.responsables || []
                                        const comprado = Boolean(item.etapa_1)
                                        const cargado = Boolean(item.etapa_2)
                                        const usaCarga = opcionesActivas.cargar
                                        const usaResponsables = opcionesActivas.responsables
                                        const tieneResponsables = usaResponsables && resps.length > 0

                                        return (
                                            <div key={item._id} className={`espacio-item-row${cargado ? ' completo' : ''}`}>
                                                <div className="espacio-item-main">
                                                    <div className="row" style={{ gap: 8 }}>
                                                        {!usaCarga ? (
                                                            !tieneResponsables && (
                                                                <input
                                                                    type="checkbox"
                                                                    checked={cargado}
                                                                    onChange={() => handleCheck(listaActiva, item, { valor: !cargado })}
                                                                    aria-label={`Marcar ${item.nombre}`}
                                                                />
                                                            )
                                                        ) : (
                                                            <div className="row" style={{ gap: 4 }}>
                                                                <button
                                                                    type="button"
                                                                    className={`btn btn-sm ${comprado ? 'btn-primary' : 'btn-secondary'}`}
                                                                    onClick={() => handleCheck(listaActiva, item, { etapa: 1 })}
                                                                    title={listaActiva.nombre_etapa_1}
                                                                >
                                                                    {comprado ? '✓ ' : ''}{listaActiva.nombre_etapa_1}
                                                                </button>
                                                                {tieneResponsables ? (
                                                                    <span
                                                                        className={`badge ${cargado ? 'badge-success' : 'badge-neutral'}`}
                                                                        title="El check final lo marcan los responsables"
                                                                    >
                                                                        {cargado ? '✓ ' : ''}{listaActiva.nombre_etapa_2}
                                                                    </span>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        className={`btn btn-sm ${cargado ? 'btn-primary' : 'btn-secondary'}`}
                                                                        onClick={() => handleCheck(listaActiva, item, { etapa: 2 })}
                                                                        title={listaActiva.nombre_etapa_2}
                                                                    >
                                                                        {cargado ? '✓ ' : ''}{listaActiva.nombre_etapa_2}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}

                                                        <span className={`espacio-item-nombre${cargado ? ' tachado' : ''}`}>
                                                            {item.nombre}
                                                        </span>
                                                        {(item.cantidad > 1 || item.cantidad_texto) && (
                                                            <span className="badge badge-neutral">
                                                                x{item.cantidad_texto || item.cantidad}
                                                            </span>
                                                        )}
                                                        {item.fk_id_gasto && (
                                                            <span className="badge badge-success">Gasto cargado</span>
                                                        )}
                                                    </div>

                                                    {opcionesActivas.responsables && (
                                                        <div className="row mt-8" style={{ gap: 6 }}>
                                                            {resps.map((r, idx) => (
                                                                <PersonaPill
                                                                    key={String(r.id_participante ?? r.id_responsable)}
                                                                    nombre={r.nombre || 'Persona'}
                                                                    color={r.color}
                                                                    indice={idx}
                                                                    activa={r.llevado}
                                                                    onClick={() => handleCheck(listaActiva, item, {
                                                                        participante_id: r.id_participante ?? r.id_responsable
                                                                    })}
                                                                    title="Tocá para marcar como llevado"
                                                                >
                                                                    {r.llevado ? '✓ ' : ''}{r.nombre || 'Persona'}
                                                                </PersonaPill>
                                                            ))}
                                                            <select
                                                                className="select input-sm"
                                                                style={{ width: 'auto', maxWidth: 160 }}
                                                                value=""
                                                                onChange={(e) => {
                                                                    if (e.target.value) handleAsignarResp(listaActiva, item, e.target.value)
                                                                }}
                                                                aria-label={`Asignar responsable a ${item.nombre}`}
                                                            >
                                                                <option value="">+ Responsable</option>
                                                                {participantes.map((p) => (
                                                                    <option key={p._id} value={p._id}>
                                                                        {resps.some((r) => String(r.id_participante ?? r.id_responsable) === String(p._id))
                                                                            ? `Quitar ${p.nombre}`
                                                                            : p.nombre}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="row" style={{ gap: 6 }}>
                                                    {onCargarComoGasto && comprado && !item.fk_id_gasto && (
                                                        <button
                                                            type="button"
                                                            className="btn btn-secondary btn-sm"
                                                            onClick={() => onCargarComoGasto(item, listaActiva)}
                                                        >
                                                            Cargar como gasto
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="btn btn-ghost btn-sm"
                                                        style={{ color: 'var(--danger)' }}
                                                        onClick={() => handleEliminarItem(listaActiva, item)}
                                                        aria-label={`Eliminar ${item.nombre}`}
                                                    >
                                                        ×
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
