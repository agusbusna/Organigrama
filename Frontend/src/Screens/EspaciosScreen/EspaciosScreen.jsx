import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import {
    crearEspacio,
    eliminarEspacio,
    obtenerEspacios,
    obtenerSugerenciasEspacio
} from '../../services/espacioService'
import { formatearFecha } from '../../utils/formato'
import {
    TIPOS_ESPACIO,
    formatearSaldoCentavos,
    infoTipoEspacio
} from '../../utils/espacios'
import './EspaciosScreen.css'

const FORM_INICIAL = {
    nombre: '',
    tipo: 'viaje',
    fecha_inicio: '',
    fecha_fin: ''
}

export default function EspaciosScreen() {
    const navigate = useNavigate()

    const [espacios, setEspacios] = useState([])
    const [sugerencias, setSugerencias] = useState({})
    const [filtroTipo, setFiltroTipo] = useState('')
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')

    const [mostrarForm, setMostrarForm] = useState(false)
    const [form, setForm] = useState(FORM_INICIAL)
    const [categoriasEdit, setCategoriasEdit] = useState([])
    const [nuevaCategoria, setNuevaCategoria] = useState('')
    const [listasSeleccionadas, setListasSeleccionadas] = useState([])
    const [guardando, setGuardando] = useState(false)
    const [errorForm, setErrorForm] = useState('')

    const cargar = useCallback(async () => {
        const [espaciosRes, sugRes] = await Promise.all([
            obtenerEspacios(),
            obtenerSugerenciasEspacio()
        ])

        if (espaciosRes.ok) {
            setEspacios(espaciosRes.data.espacios)
            setError('')
        } else {
            setError(espaciosRes.message)
        }

        if (sugRes.ok) {
            setSugerencias(sugRes.data.sugerencias || {})
        }

        setCargando(false)
    }, [])

    useEffect(() => {
        let activo = true
        Promise.all([obtenerEspacios(), obtenerSugerenciasEspacio()]).then(([espaciosRes, sugRes]) => {
            if (!activo) return
            if (espaciosRes.ok) {
                setEspacios(espaciosRes.data.espacios)
                setError('')
            } else {
                setError(espaciosRes.message)
            }
            if (sugRes.ok) {
                setSugerencias(sugRes.data.sugerencias || {})
            }
            setCargando(false)
        })
        return () => { activo = false }
    }, [])

    function abrirForm() {
        const sug = sugerencias[FORM_INICIAL.tipo]
        setForm(FORM_INICIAL)
        setCategoriasEdit(sug?.categorias_gasto || [])
        setListasSeleccionadas(sug?.listas || [])
        setErrorForm('')
        setMostrarForm(true)
    }

    function seleccionarTipo(tipo) {
        const sug = sugerencias[tipo]
        setForm((prev) => ({ ...prev, tipo }))
        setCategoriasEdit(sug?.categorias_gasto ? [...sug.categorias_gasto] : [])
        setListasSeleccionadas(sug?.listas ? sug.listas.map((l) => ({ ...l, incluir: true })) : [])
    }

    function agregarCategoria() {
        const texto = nuevaCategoria.trim()
        if (!texto) return
        if (!categoriasEdit.some((c) => c.toLowerCase() === texto.toLowerCase())) {
            setCategoriasEdit((prev) => [...prev, texto])
        }
        setNuevaCategoria('')
    }

    function quitarCategoria(cat) {
        setCategoriasEdit((prev) => prev.filter((c) => c !== cat))
    }

    function toggleListaSugerida(idx) {
        setListasSeleccionadas((prev) =>
            prev.map((l, i) => (i === idx ? { ...l, incluir: l.incluir === false ? true : false } : l))
        )
    }

    async function handleCrear(event) {
        event.preventDefault()
        setErrorForm('')

        if (!form.nombre.trim()) {
            setErrorForm('Ingresá un nombre para el espacio')
            return
        }

        if (form.fecha_inicio && form.fecha_fin && form.fecha_inicio > form.fecha_fin) {
            setErrorForm('La fecha de inicio no puede ser posterior a la de fin')
            return
        }

        const listasParaCrear = listasSeleccionadas
            .filter((l) => l.incluir !== false)
            .map(({ titulo, descripcion, usar_segunda_etapa, usar_responsables }) => ({
                titulo,
                descripcion,
                usar_segunda_etapa,
                usar_responsables
            }))

        setGuardando(true)
        const res = await crearEspacio({
            nombre: form.nombre.trim(),
            tipo: form.tipo,
            fecha_inicio: form.fecha_inicio || null,
            fecha_fin: form.fecha_fin || null,
            categorias_gasto: categoriasEdit,
            listas_sugeridas: listasParaCrear
        })
        setGuardando(false)

        if (!res.ok) {
            setErrorForm(res.message)
            return
        }

        setMostrarForm(false)
        navigate(`/espacios/${res.data.espacio._id}`)
    }

    async function handleEliminar(event, espacio) {
        event.stopPropagation()
        if (!window.confirm(`¿Eliminar el espacio "${espacio.nombre}"?`)) return

        const res = await eliminarEspacio(espacio._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        cargar()
    }

    const espaciosFiltrados = filtroTipo
        ? espacios.filter((e) => e.tipo === filtroTipo)
        : espacios

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <div className="page-header">
                    <div>
                        <div className="title-with-info">
                            <h1 className="page-title">Espacios</h1>
                            <InfoTooltip etiqueta="Cómo funcionan los Espacios">
                                Cada Espacio reúne participantes, listas y gastos de un viaje, evento, convivencia o compra.
                                Al elegir el tipo, te sugerimos listas y categorías editables.
                            </InfoTooltip>
                        </div>
                    </div>
                    {!mostrarForm && (
                        <button type="button" className="btn btn-primary btn-lg" onClick={abrirForm}>
                            + Nuevo espacio
                        </button>
                    )}
                </div>

                {mostrarForm && (
                    <form className="card mb-12 espacio-form" onSubmit={handleCrear}>
                        <h2 className="card-title">Crear espacio</h2>

                        <div className="espacio-form-fila">
                            <div className="field">
                                <label htmlFor="espacio-nombre">Nombre</label>
                                <input
                                    className="input"
                                    id="espacio-nombre"
                                    placeholder="Ej: Bariloche 2027, Depto Palermo, Asado del sábado"
                                    value={form.nombre}
                                    onChange={(e) => setForm((prev) => ({ ...prev, nombre: e.target.value }))}
                                />
                            </div>
                        </div>

                        <div className="field">
                            <span className="field-label">Tipo de espacio</span>
                            <div className="espacio-tipos-grid" role="group" aria-label="Tipo de espacio">
                                {TIPOS_ESPACIO.map((t) => (
                                    <button
                                        key={t.valor}
                                        type="button"
                                        className={`espacio-tipo-btn${form.tipo === t.valor ? ' activo' : ''}`}
                                        aria-pressed={form.tipo === t.valor}
                                        onClick={() => seleccionarTipo(t.valor)}
                                    >
                                        {t.etiqueta}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="espacio-fechas-grid">
                            <div className="field">
                                <label htmlFor="espacio-inicio">Fecha inicio (opcional)</label>
                                <input
                                    type="date"
                                    className="input"
                                    id="espacio-inicio"
                                    value={form.fecha_inicio}
                                    onChange={(e) => setForm((prev) => ({ ...prev, fecha_inicio: e.target.value }))}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="espacio-fin">Fecha fin (opcional)</label>
                                <input
                                    type="date"
                                    className="input"
                                    id="espacio-fin"
                                    value={form.fecha_fin}
                                    onChange={(e) => setForm((prev) => ({ ...prev, fecha_fin: e.target.value }))}
                                />
                            </div>
                        </div>

                        {listasSeleccionadas.length > 0 && (
                            <div className="field">
                                <span className="field-label">Listas sugeridas (editable luego)</span>
                                <div className="espacio-sug-listas">
                                    {listasSeleccionadas.map((l, idx) => (
                                        <label key={l.titulo + idx} className="espacio-check-row">
                                            <input
                                                type="checkbox"
                                                checked={l.incluir !== false}
                                                onChange={() => toggleListaSugerida(idx)}
                                            />
                                            <span>
                                                <strong>{l.titulo}</strong>
                                                {l.descripcion && <span className="muted small"> · {l.descripcion}</span>}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="field">
                            <span className="field-label">Categorías de gasto sugeridas</span>
                            <div className="espacio-chips">
                                {categoriasEdit.map((cat) => (
                                    <span key={cat} className="badge badge-neutral espacio-chip">
                                        {cat}
                                        <button
                                            type="button"
                                            className="espacio-chip-remove"
                                            onClick={() => quitarCategoria(cat)}
                                            aria-label={`Quitar ${cat}`}
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                            </div>
                            <div className="row" style={{ marginTop: 6 }}>
                                <input
                                    className="input input-sm"
                                    style={{ maxWidth: 240 }}
                                    placeholder="Agregar categoría..."
                                    value={nuevaCategoria}
                                    onChange={(e) => setNuevaCategoria(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault()
                                            agregarCategoria()
                                        }
                                    }}
                                />
                                <button type="button" className="btn btn-secondary btn-sm" onClick={agregarCategoria}>
                                    + Agregar
                                </button>
                            </div>
                        </div>

                        {errorForm && <div className="alert alert-error">{errorForm}</div>}

                        <div className="form-actions">
                            <button type="button" className="btn btn-secondary" onClick={() => setMostrarForm(false)}>
                                Cancelar
                            </button>
                            <button type="submit" className="btn btn-primary" disabled={guardando}>
                                {guardando ? 'Creando...' : 'Crear espacio'}
                            </button>
                        </div>
                    </form>
                )}

                <div className="row mb-12">
                    <div className="row">
                        <button
                            type="button"
                            className={`btn btn-sm ${filtroTipo === '' ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setFiltroTipo('')}
                        >
                            Todos
                        </button>
                        {TIPOS_ESPACIO.map((t) => (
                            <button
                                key={t.valor}
                                type="button"
                                className={`btn btn-sm ${filtroTipo === t.valor ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => setFiltroTipo(t.valor)}
                            >
                                {t.etiqueta}
                            </button>
                        ))}
                    </div>
                    <div className="spacer"></div>
                    <span className="muted small">{espaciosFiltrados.length} espacio(s)</span>
                </div>

                {error && <div className="alert alert-error mb-12">{error}</div>}
                {cargando && <div className="empty">Cargando espacios...</div>}

                {!cargando && espacios.length === 0 && (
                    <div className="empty">
                        <strong>No tenés espacios todavía</strong>
                        Creá tu primer espacio para organizar participantes, listas y gastos en un solo lugar.
                    </div>
                )}

                {!cargando && espacios.length > 0 && espaciosFiltrados.length === 0 && (
                    <div className="empty">
                        <strong>No hay espacios de este tipo</strong>
                        Tenés {espacios.length} espacio(s) en otras categorías.{' '}
                        <button type="button" className="btn btn-secondary btn-sm mt-8" onClick={() => setFiltroTipo('')}>
                            Ver todos
                        </button>
                    </div>
                )}

                {!cargando && espaciosFiltrados.length > 0 && (
                    <div className="grid grid-2">
                        {espaciosFiltrados.map((espacio) => {
                            const info = infoTipoEspacio(espacio.tipo)
                            const saldoArs = espacio.resumen?.mi_saldo_centavos?.ARS || 0
                            const saldoUsd = espacio.resumen?.mi_saldo_centavos?.USD || 0
                            const esOrg = espacio.mi_rol === 'organizador'

                            return (
                                <article key={espacio._id} className="card lista-card espacio-card">
                                    <div className="row row-between" style={{ alignItems: 'flex-start' }}>
                                        <div style={{ minWidth: 0 }}>
                                            <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                                                <span className={`badge ${info.badge}`}>{info.etiqueta}</span>
                                                <span className={`badge ${esOrg ? 'badge-primary' : 'badge-neutral'}`}>
                                                    {esOrg ? 'Organizador' : 'Participante'}
                                                </span>
                                            </div>
                                            <h3 className="espacio-card-titulo">{espacio.nombre}</h3>
                                            {(espacio.fecha_inicio || espacio.fecha_fin) && (
                                                <p className="muted tiny mb-0 mt-8">
                                                    {espacio.fecha_inicio ? formatearFecha(espacio.fecha_inicio) : 'Sin inicio'}
                                                    {' → '}
                                                    {espacio.fecha_fin ? formatearFecha(espacio.fecha_fin) : 'Sin fin'}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="stats-row">
                                        <div className="stat">
                                            <div className="stat-label">Personas</div>
                                            <div className="stat-value">{espacio.cantidad_participantes}</div>
                                        </div>
                                        <div className="stat">
                                            <div className="stat-label">Pendientes</div>
                                            <div className="stat-value">{espacio.resumen?.items_pendientes ?? 0}</div>
                                        </div>
                                        <div className={`stat ${saldoArs > 0 ? 'success' : saldoArs < 0 ? 'danger' : ''}`}>
                                            <div className="stat-label">Mi saldo ARS</div>
                                            <div className="stat-value" style={{ fontSize: '1rem' }}>
                                                {formatearSaldoCentavos(saldoArs, 'ARS')}
                                            </div>
                                        </div>
                                    </div>

                                    {saldoUsd !== 0 && (
                                        <div className={`small strong ${saldoUsd > 0 ? 'texto-success' : 'texto-danger'}`}>
                                            Mi saldo USD: {formatearSaldoCentavos(saldoUsd, 'USD')}
                                        </div>
                                    )}

                                    <div className="row row-between" style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                                        <span className="muted tiny">
                                            {espacio.resumen?.items_asignados_a_mi ?? 0} ítem(s) asignados a vos
                                        </span>
                                        <div className="row">
                                            <button
                                                type="button"
                                                className="btn btn-primary btn-sm"
                                                onClick={() => navigate(`/espacios/${espacio._id}`)}
                                            >
                                                Abrir
                                            </button>
                                            {esOrg && (
                                                <button
                                                    type="button"
                                                    className="btn btn-ghost btn-sm"
                                                    style={{ color: 'var(--danger)' }}
                                                    onClick={(e) => handleEliminar(e, espacio)}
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
