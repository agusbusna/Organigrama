import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { crearPlantilla, obtenerPlantillas } from '../../services/plantillaService'
import './PlantillasScreen.css'

const FORM_INICIAL = {
    titulo: '',
    tipo: 'compra',
    descripcion: '',
    items: ''
}

export default function PlantillasScreen() {
    const navigate = useNavigate()

    const [plantillas, setPlantillas] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')

    const [textoBuscar, setTextoBuscar] = useState('')
    const [buscar, setBuscar] = useState('')
    const [filtroTipo, setFiltroTipo] = useState('')

    const [mostrarForm, setMostrarForm] = useState(false)
    const [form, setForm] = useState(FORM_INICIAL)
    const [errorForm, setErrorForm] = useState('')
    const [guardando, setGuardando] = useState(false)

    useEffect(() => {
        let activo = true

        const filtros = {}
        if (buscar.trim()) filtros.buscar = buscar.trim()
        if (filtroTipo) filtros.tipo = filtroTipo

        obtenerPlantillas(filtros).then((data) => {
            if (!activo) return

            if (data.ok) {
                setPlantillas(data.data.plantillas)
                setError('')
            } else {
                setError(data.message)
            }

            setCargando(false)
        })

        return () => {
            activo = false
        }
    }, [buscar, filtroTipo])

    function handleBuscar(event) {
        event.preventDefault()
        setBuscar(textoBuscar)
    }

    function handleChange(event) {
        const { name, value } = event.target
        setForm({ ...form, [name]: value })
    }

    async function handleCrear(event) {
        event.preventDefault()
        setErrorForm('')

        if (!form.titulo.trim()) {
            setErrorForm('Ingresá un título para la plantilla')
            return
        }

        const items = form.items
            .split('\n')
            .map((linea) => linea.trim())
            .filter(Boolean)
            .map((nombre) => ({ nombre }))

        if (items.length === 0) {
            setErrorForm('Agregá al menos un ítem (uno por línea)')
            return
        }

        setGuardando(true)
        const data = await crearPlantilla({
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
        navigate(`/plantillas/${data.data.plantilla._id}`)
    }

    const filtros = [
        { valor: '', etiqueta: 'Todas' },
        { valor: 'compra', etiqueta: 'Compras' },
        { valor: 'general', etiqueta: 'Generales' }
    ]

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <div className="page-header">
                    <div>
                        <div className="title-with-info">
                            <h1 className="page-title">Plantillas</h1>
                            <InfoTooltip etiqueta="Cómo funcionan las plantillas">
                                Plantillas públicas creadas por la comunidad. Al usar una plantilla se clona en una lista
                                nueva y propia: podés editarla libremente sin modificar la original. También podés sugerir
                                mejoras para que el creador las acepte o rechace.
                            </InfoTooltip>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="btn btn-primary btn-lg"
                        onClick={() => setMostrarForm((valor) => !valor)}
                    >
                        {mostrarForm ? 'Cancelar' : '+ Nueva plantilla'}
                    </button>
                </div>

                {mostrarForm && (
                    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCrear}>
                        <h2 className="card-title">Crear plantilla desde cero</h2>
                        <p className="muted small" style={{ marginTop: 0 }}>
                            También podés guardar como plantilla cualquiera de tus listas desde el detalle de la lista.
                        </p>

                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="plantilla-titulo">Título</label>
                                <input
                                    className="input"
                                    id="plantilla-titulo"
                                    name="titulo"
                                    placeholder="Ej: Lista para camping"
                                    value={form.titulo}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="plantilla-tipo">Tipo</label>
                                <select
                                    className="select"
                                    id="plantilla-tipo"
                                    name="tipo"
                                    value={form.tipo}
                                    onChange={handleChange}
                                >
                                    <option value="compra">Compra (Comprado / Cargado)</option>
                                    <option value="general">General (Listo / Cargado)</option>
                                </select>
                            </div>
                            <div className="field field-full">
                                <label htmlFor="plantilla-descripcion">Descripción (opcional)</label>
                                <input
                                    className="input"
                                    id="plantilla-descripcion"
                                    name="descripcion"
                                    placeholder="Ej: Cosas para llevar de camping"
                                    value={form.descripcion}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="field field-full">
                                <label htmlFor="plantilla-items">Ítems (uno por línea)</label>
                                <textarea
                                    className="textarea"
                                    id="plantilla-items"
                                    name="items"
                                    placeholder={'Carpa\nBolsa de dormir\nLinterna'}
                                    value={form.items}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        {errorForm && <div className="alert alert-error mt-8">{errorForm}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={guardando}>
                                {guardando ? 'Creando...' : 'Crear plantilla'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setMostrarForm(false)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                <div className="card" style={{ marginBottom: 16 }}>
                    <form className="row plantillas-busqueda-form" onSubmit={handleBuscar}>
                        <input
                            className="input plantillas-busqueda-input"
                            placeholder="Buscar plantilla por título o descripción..."
                            value={textoBuscar}
                            onChange={(event) => setTextoBuscar(event.target.value)}
                        />
                        <button type="submit" className="btn btn-primary">
                            Buscar
                        </button>
                        {buscar && (
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => {
                                    setTextoBuscar('')
                                    setBuscar('')
                                }}
                            >
                                Limpiar
                            </button>
                        )}
                        <div className="spacer"></div>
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
                    </form>
                </div>

                {error && <div className="alert alert-error mb-12">{error}</div>}

                {cargando && <div className="empty">Cargando plantillas...</div>}

                {!cargando && plantillas.length === 0 && (
                    <div className="empty">
                        <strong>No hay plantillas para mostrar</strong>
                        Probá con otra búsqueda, creá una nueva o guardá una de tus listas como plantilla.
                    </div>
                )}

                {!cargando && plantillas.length > 0 && (
                    <div className="grid grid-2 plantillas-grid">
                        {plantillas.map((plantilla) => (
                            <article key={plantilla._id} className="card lista-card">
                                <div className="lista-card-header">
                                    <div>
                                        <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                                            <span className={`badge ${plantilla.tipo === 'compra' ? 'badge-primary' : 'badge-info'}`}>
                                                {plantilla.tipo === 'compra' ? 'Compra' : 'General'}
                                            </span>
                                            <span className="badge badge-neutral">{plantilla.items.length} ítem(s)</span>
                                        </div>
                                        <h3>{plantilla.titulo}</h3>
                                        {plantilla.descripcion && (
                                            <p className="muted small mb-0">{plantilla.descripcion}</p>
                                        )}
                                    </div>
                                </div>

                                <div className="small muted">
                                    Creada por <span className="strong">{plantilla.fk_id_creador?.nombre || 'Usuario'}</span>
                                    {' · '}
                                    Usada {plantilla.veces_clonada} {plantilla.veces_clonada === 1 ? 'vez' : 'veces'}
                                </div>

                                <div className="row row-between">
                                    <div className="small muted">
                                        Etapas: {plantilla.nombre_etapa_1} → {plantilla.nombre_etapa_2}
                                    </div>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => navigate(`/plantillas/${plantilla._id}`)}
                                    >
                                        Ver plantilla
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </main>
        </div>
    )
}
