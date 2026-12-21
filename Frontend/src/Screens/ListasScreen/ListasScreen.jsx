import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { crearLista, eliminarLista, obtenerListas } from '../../services/listaService'
import './ListasScreen.css'

const FORM_INICIAL = {
    titulo: '',
    usar_segunda_etapa: true,
    usar_responsables: false,
    descripcion: '',
    items: ''
}

export default function ListasScreen() {
    const navigate = useNavigate()
    const [listas, setListas] = useState([])
    const [totalSinFiltro, setTotalSinFiltro] = useState(0)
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
            setTotalSinFiltro(data.data.total_sin_filtro ?? data.data.listas.length)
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
                setTotalSinFiltro(data.data.total_sin_filtro ?? data.data.listas.length)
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
            usar_segunda_etapa: form.usar_segunda_etapa,
            usar_responsables: form.usar_responsables,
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
    const esEventoForm = form.usar_responsables

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <div className="page-header">
                    <div>
                        <div className="title-with-info">
                            <h1 className="page-title">Mis listas</h1>
                            <InfoTooltip etiqueta="Cómo funcionan las listas">
                                Armá listas de compras o generales con dos vistas: «Compra»
                                o «Checklist». Al marcar un ítem como comprado o listo pasa a la «Checklist»; también podés agregar
                                directo a «Checklist» lo que ya tenés en casa. Además podés crear listas de evento con responsables:
                                un checklist directo donde cada persona marca lo que lleva. Acá aparecen también las listas que otros
                                usuarios compartieron con vos.
                            </InfoTooltip>
                        </div>
                    </div>
                    {!mostrarForm && (
                        <button
                            type="button"
                            className="btn btn-primary btn-lg"
                            onClick={() => setMostrarForm(true)}
                        >
                            + Nueva lista
                        </button>
                    )}
                </div>

                {mostrarForm && (
                    <form className="card mb-12 lista-form" onSubmit={handleCrear}>
                        <h2 className="card-title">Crear lista</h2>

                        <div className="field">
                            <span className="field-label">¿Cómo querés usar esta lista?</span>
                            <div className="tipo-opciones-simples">
                                <label className="tipo-opcion-check">
                                    <input
                                        type="checkbox"
                                        checked={form.usar_segunda_etapa}
                                        onChange={(e) => setForm({ ...form, usar_segunda_etapa: e.target.checked })}
                                    />
                                    <span>
                                        <strong>¿Confirmar carga en una segunda etapa?</strong>
                                        <span className="tiny muted" style={{ display: 'block' }}>
                                            Primero marcás «Comprado» / «Listo» y después «Cargado».
                                        </span>
                                    </span>
                                </label>
                                <label className="tipo-opcion-check">
                                    <input
                                        type="checkbox"
                                        checked={form.usar_responsables}
                                        onChange={(e) => setForm({ ...form, usar_responsables: e.target.checked })}
                                    />
                                    <span>
                                        <strong>¿Asignar responsables?</strong>
                                        <span className="tiny muted" style={{ display: 'block' }}>
                                            Cada ítem puede tener uno o varios responsables.
                                        </span>
                                    </span>
                                </label>
                            </div>
                        </div>

                        <div className="lista-form-fila">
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
                                <label htmlFor="descripcion">
                                    Descripción <span className="label-hint">(opcional)</span>
                                </label>
                                <input
                                    className="input"
                                    id="descripcion"
                                    name="descripcion"
                                    placeholder="Ej: Para el asado del sábado"
                                    value={form.descripcion}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="field">
                            <div className="field-label-row">
                                <label htmlFor="items">
                                    Ítems iniciales <span className="label-hint">(uno por línea)</span>
                                </label>
                                {esEventoForm && (
                                    <InfoTooltip etiqueta="Ejemplos de ítems con responsables">
                                        Podés asignar responsables entre paréntesis: «Licuadora (Agus)» o «Sábanas (Agus, Sofi)».
                                        Si un responsable no existe, se le asigna directamente al usuario que crea el item.
                                    </InfoTooltip>
                                )}
                            </div>
                            <textarea
                                className="textarea"
                                id="items"
                                name="items"
                                rows={5}
                                placeholder={esEventoForm
                                    ? 'item (usuario)'
                                    : 'Leche\nPan\nCarbón'}
                                value={form.items}
                                onChange={handleChange}
                            />
                        </div>

                        {errorForm && <div className="alert alert-error">{errorForm}</div>}

                        <div className="form-actions lista-form-acciones">
                            <button type="button" className="btn btn-secondary" onClick={() => setMostrarForm(false)}>
                                Cancelar
                            </button>
                            <button type="submit" className="btn btn-primary" disabled={guardando}>
                                {guardando ? 'Creando...' : 'Crear lista'}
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
                    filtroTipo && totalSinFiltro > 0 ? (
                        <div className="empty">
                            <strong>No hay listas de este tipo</strong>
                            Tenés {totalSinFiltro} lista(s) en otras categorías.
                            <div className="mt-8">
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setFiltroTipo('')}
                                >
                                    Ver todas las listas
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="empty">
                            <strong>No tenés listas todavía</strong>
                            Creá tu primera lista con el botón «Nueva lista» o usá una plantilla de la sección Plantillas.
                        </div>
                    )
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
                            const etiquetaTipo = lista.tipo === 'compra'
                                ? 'Compra'
                                : esEvento
                                    ? 'Evento con responsables'
                                    : 'General'

                            return (
                                <article key={lista._id} className={`card lista-card ${esPropia ? '' : 'compartida'}`}>
                                    <div className="lista-card-heading">
                                        <div className="lista-card-kicker">
                                            <span className={`lista-tipo lista-tipo-${lista.tipo}`}>{etiquetaTipo}</span>
                                            {resumen.completada && <span className="badge badge-success">Completada</span>}
                                        </div>
                                        <h3 className="lista-card-titulo">{lista.titulo}</h3>
                                        {lista.descripcion && (
                                            <p className="lista-card-descripcion">{lista.descripcion}</p>
                                        )}
                                        <p className="lista-card-meta">
                                            {esPropia
                                                ? 'Tu lista'
                                                : `Compartida conmigo · ${lista.rol === 'editar' ? 'puede editar' : 'solo agregar'}`}
                                            {' · '}{resumen.total_items} ítem(s)
                                            {esPropia && compartidos.length > 0 && ` · compartida con ${compartidos.length}`}
                                            {!esPropia && (
                                                <>
                                                    {' · creada por '}
                                                    <span className="strong">{creador?.nombre || 'otro usuario'}</span>
                                                    {creador?.email ? ` (${creador.email})` : ''}
                                                </>
                                            )}
                                            {lista.fk_id_plantilla_origen ? ' · desde plantilla' : ''}
                                        </p>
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

                                    <div className="lista-card-footer">
                                        <span className="lista-card-pendiente">
                                            {esEvento
                                                ? (sinAsignar > 0 ? `Sin asignar: ${sinAsignar}` : 'Todos los ítems tienen responsables')
                                                : `Para cargar: ${resumen.para_cargar}`}
                                        </span>
                                        <div className="lista-card-acciones">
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
                                                    className="btn btn-ghost btn-sm lista-eliminar"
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
