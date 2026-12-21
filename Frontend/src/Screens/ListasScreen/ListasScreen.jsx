import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { crearLista, eliminarLista, obtenerListas } from '../../services/listaService'
import './ListasScreen.css'

const FORM_INICIAL = {
    titulo: '',
    tipo: 'compra',
    descripcion: '',
    items: ''
}

export default function ListasScreen() {
    const navigate = useNavigate()
    const [listas, setListas] = useState([])
    const [filtroTipo, setFiltroTipo] = useState('')
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mostrarForm, setMostrarForm] = useState(false)
    const [form, setForm] = useState(FORM_INICIAL)
    const [guardando, setGuardando] = useState(false)
    const [errorForm, setErrorForm] = useState('')

    const cargarListas = useCallback(async () => {
        const data = await obtenerListas(filtroTipo ? { tipo: filtroTipo } : {})

        if (data.ok) {
            setListas(data.data.listas)
            setError('')
        } else {
            setError(data.message)
        }

        setCargando(false)
    }, [filtroTipo])

    useEffect(() => {
        let activo = true

        obtenerListas(filtroTipo ? { tipo: filtroTipo } : {}).then((data) => {
            if (!activo) return

            if (data.ok) {
                setListas(data.data.listas)
                setError('')
            } else {
                setError(data.message)
            }

            setCargando(false)
        })

        return () => {
            activo = false
        }
    }, [filtroTipo])

    function handleChange(event) {
        const { name, value } = event.target
        setForm({ ...form, [name]: value })
    }

    async function handleCrear(event) {
        event.preventDefault()
        setErrorForm('')

        if (!form.titulo.trim()) {
            setErrorForm('Ingresá un título para la lista')
            return
        }

        /* Cada linea no vacia del textarea se convierte en un item */
        const items = form.items
            .split('\n')
            .map((linea) => linea.trim())
            .filter(Boolean)
            .map((nombre) => ({ nombre }))

        setGuardando(true)
        const data = await crearLista({
            titulo: form.titulo,
            tipo: form.tipo,
            descripcion: form.descripcion,
            items
        })
        setGuardando(false)

        if (!data.ok) {
            setErrorForm(data.message)
            return
        }

        setForm(FORM_INICIAL)
        setMostrarForm(false)
        navigate(`/listas/${data.data.lista._id}`)
    }

    async function handleEliminar(event, lista) {
        event.stopPropagation()

        if (!window.confirm(`¿Eliminar la lista "${lista.titulo}"? Esta acción no se puede deshacer.`)) {
            return
        }

        const data = await eliminarLista(lista._id)

        if (!data.ok) {
            setError(data.message)
            return
        }

        cargarListas()
    }

    const filtros = [
        { valor: '', etiqueta: 'Todas' },
        { valor: 'compra', etiqueta: 'Compras' },
        { valor: 'general', etiqueta: 'Generales' },
        { valor: 'evento', etiqueta: 'Eventos' }
    ]
    const esEventoForm = form.tipo === 'evento'

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <div className="page-header">
                    <div>
                        <div className="title-with-info">
                            <h1 className="page-title">Mis listas</h1>
                            <InfoTooltip etiqueta="Cómo funcionan las listas">
                                Armá listas de compras o generales (camping, viaje, mudanza...) con dos vistas: «Comprar» (o «Preparar»)
                                y «Cargar». Al marcar un ítem como comprado o listo aparece pendiente en «Cargar»; también podés agregar
                                directo a «Cargar» lo que ya tenés en casa. Además podés crear listas de evento con responsables:
                                un checklist directo donde cada persona marca lo que lleva. Acá aparecen también las listas que otros
                                usuarios compartieron con vos.
                            </InfoTooltip>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="btn btn-primary btn-lg"
                        onClick={() => setMostrarForm((valor) => !valor)}
                    >
                        {mostrarForm ? 'Cancelar' : '+ Nueva lista'}
                    </button>
                </div>

                {mostrarForm && (
                    <form className="card mb-12" onSubmit={handleCrear}>
                        <h2 className="card-title">Crear lista</h2>
                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="titulo">Título</label>
                                <input
                                    className="input"
                                    id="titulo"
                                    name="titulo"
                                    placeholder="Ej: Compra del súper"
                                    value={form.titulo}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="tipo">Tipo de lista</label>
                                <select className="select" id="tipo" name="tipo" value={form.tipo} onChange={handleChange}>
                                    <option value="compra">Lista normal · Compra (Comprar → Cargar)</option>
                                    <option value="general">Lista normal · General (Preparar → Cargar)</option>
                                    <option value="evento">Lista de evento con responsables (checklist directo)</option>
                                </select>
                                <p className="small muted" style={{ margin: '6px 0 0' }}>
                                    {esEventoForm
                                        ? 'Nace como checklist (no tiene vista Comprar/Preparar). Cada ítem puede tener uno o varios responsables, con pestañas por persona y tildado por persona.'
                                        : 'Una lista con dos vistas: al marcar un ítem como comprado o listo aparece pendiente en «Cargar». También podés agregar ítems directo a «Cargar».'}
                                </p>
                            </div>
                            <div className="field field-full">
                                <label htmlFor="descripcion">Descripción (opcional)</label>
                                <input
                                    className="input"
                                    id="descripcion"
                                    name="descripcion"
                                    placeholder="Ej: Para el asado del sábado"
                                    value={form.descripcion}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="field field-full">
                                <label htmlFor="items">
                                    {esEventoForm
                                        ? 'Ítems iniciales (opcional, uno por línea; podés asignar responsables entre paréntesis)'
                                        : 'Ítems iniciales (opcional, uno por línea)'}
                                </label>
                                <textarea
                                    className="textarea"
                                    id="items"
                                    name="items"
                                    placeholder={esEventoForm
                                        ? 'Licuadora (Agus)\nMini pimer (Sofi)\nSábanas (Agus, Sofi)\nCarbón'
                                        : 'Leche\nPan\nCarbón'}
                                    value={form.items}
                                    onChange={handleChange}
                                />
                                {esEventoForm && (
                                    <p className="small muted" style={{ margin: '6px 0 0' }}>
                                        Ejemplos: «Licuadora (Agus)» o «Sábanas (Agus, Sofi)». Si un responsable no existe, se crea automáticamente.
                                    </p>
                                )}
                            </div>
                        </div>

                        {errorForm && <div className="alert alert-error mt-8">{errorForm}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={guardando}>
                                {guardando ? 'Creando...' : 'Crear lista'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setMostrarForm(false)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                <div className="row mb-12">
                    <div className="row">
                        {filtros.map((filtro) => (
                            <button
                                key={filtro.valor || 'todas'}
                                type="button"
                                className={`btn btn-sm ${filtroTipo === filtro.valor ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => setFiltroTipo(filtro.valor)}
                            >
                                {filtro.etiqueta}
                            </button>
                        ))}
                    </div>
                    <div className="spacer"></div>
                    <span className="muted small">{listas.length} lista(s)</span>
                </div>

                {error && <div className="alert alert-error mb-12">{error}</div>}

                {cargando && <div className="empty">Cargando listas...</div>}

                {!cargando && listas.length === 0 && (
                    <div className="empty">
                        <strong>No tenés listas todavía</strong>
                        Creá tu primera lista con el botón «Nueva lista» o usá una plantilla de la sección Plantillas.
                    </div>
                )}

                {!cargando && listas.length > 0 && (
                    <div className="grid grid-2 listas-grid">
                        {listas.map((lista) => {
                            const resumen = lista.resumen
                            const esPropia = !lista.rol || lista.rol === 'creador'
                            const esEvento = lista.tipo === 'evento'
                            const itemsLista = lista.items || []
                            const sinAsignar = itemsLista.filter((item) => (item.responsables || []).length === 0).length
                            const compartidos = lista.compartidos || []
                            const creador = typeof lista.fk_id_creador === 'object' && lista.fk_id_creador !== null
                                ? lista.fk_id_creador
                                : null

                            return (
                                <article key={lista._id} className={`card lista-card ${esPropia ? '' : 'compartida'}`}>
                                    <div className="lista-card-header">
                                        <div>
                                            <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                                                <span className={`badge ${lista.tipo === 'compra' ? 'badge-primary' : esEvento ? 'badge-evento' : 'badge-info'}`}>
                                                    {lista.tipo === 'compra' ? 'Compra' : esEvento ? 'Evento con responsables' : 'General'}
                                                </span>
                                                {!esPropia && (
                                                    <span className="badge badge-warning">
                                                        Compartida conmigo · {lista.rol === 'editar' ? 'puede editar' : 'solo agregar'}
                                                    </span>
                                                )}
                                                {esPropia && compartidos.length > 0 && (
                                                    <span className="badge badge-info">Compartida con {compartidos.length}</span>
                                                )}
                                                {resumen.completada && <span className="badge badge-success">Completada</span>}
                                                {lista.fk_id_plantilla_origen && <span className="badge badge-neutral">Desde plantilla</span>}
                                            </div>
                                            <h3>{lista.titulo}</h3>
                                            {lista.descripcion && <p className="muted small mb-0">{lista.descripcion}</p>}
                                            {!esPropia && (
                                                <p className="muted small mb-0">
                                                    Creada por <span className="strong">{creador?.nombre || 'otro usuario'}</span>
                                                    {creador?.email ? ` (${creador.email})` : ''}
                                                </p>
                                            )}
                                        </div>
                                        <span className="badge badge-neutral">{resumen.total_items} ítem(s)</span>
                                    </div>

                                    <div className="stack-sm">
                                        {esEvento ? (
                                            <div className="progress-group">
                                                <div className="progress-label">
                                                    <span>{lista.nombre_etapa_2} · checklist</span>
                                                    <span>{resumen.etapa_2_completos}/{resumen.total_items}</span>
                                                </div>
                                                <div className="progress">
                                                    <div className="progress-bar" style={{ width: `${resumen.porcentaje_etapa_2}%` }}></div>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="progress-group">
                                                    <div className="progress-label">
                                                        <span>{lista.nombre_etapa_1}</span>
                                                        <span>
                                                            {resumen.comprados ?? resumen.etapa_1_completos}/{resumen.total_comprar ?? resumen.total_items}
                                                        </span>
                                                    </div>
                                                    <div className="progress">
                                                        <div
                                                            className="progress-bar success"
                                                            style={{ width: `${resumen.porcentaje_comprar ?? resumen.porcentaje_etapa_1}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                                <div className="progress-group">
                                                    <div className="progress-label">
                                                        <span>{lista.nombre_etapa_2}</span>
                                                        <span>
                                                            {resumen.etapa_2_completos}/{resumen.total_cargar ?? resumen.total_items}
                                                        </span>
                                                    </div>
                                                    <div className="progress">
                                                        <div
                                                            className="progress-bar"
                                                            style={{ width: `${resumen.porcentaje_carga ?? resumen.porcentaje_etapa_2}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <div className="row row-between">
                                        <span className="small muted">
                                            {esEvento
                                                ? (sinAsignar > 0 ? `Sin asignar: ${sinAsignar}` : 'Todos los ítems tienen responsables')
                                                : `Para cargar: ${resumen.para_cargar}`}
                                        </span>
                                        <div className="row">
                                            <button
                                                type="button"
                                                className="btn btn-primary btn-sm"
                                                onClick={() => navigate(`/listas/${lista._id}`)}
                                            >
                                                {esPropia ? 'Abrir lista' : 'Ver lista'}
                                            </button>
                                            {esPropia && (
                                                <button
                                                    type="button"
                                                    className="btn btn-danger btn-sm"
                                                    onClick={(event) => handleEliminar(event, lista)}
                                                >
                                                    Eliminar
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                )}
            </main>
        </div>
    )
}
