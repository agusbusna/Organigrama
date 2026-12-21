import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { crearGrupo, eliminarGrupo, obtenerGrupos } from '../../services/cuentasClarasService'
import { importarGrupoComoEspacio } from '../../services/espacioService'
import { formatearFechaHora, formatearMoneda } from '../../utils/formato'
import './CuentasClarasScreen.css'

const FORM_INICIAL = {
    nombre: '',
    descripcion: '',
    moneda: 'ARS'
}

const MONEDAS_SUGERIDAS = ['ARS', 'USD', 'EUR', 'BRL', 'UYU']

export default function CuentasClarasScreen() {
    const navigate = useNavigate()

    const [grupos, setGrupos] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')

    const [mostrarForm, setMostrarForm] = useState(false)
    const [form, setForm] = useState(FORM_INICIAL)
    const [errorForm, setErrorForm] = useState('')
    const [guardando, setGuardando] = useState(false)

    const cargarGrupos = useCallback(async () => {
        const data = await obtenerGrupos()

        if (data.ok) {
            setGrupos(data.data.grupos)
            setError('')
        } else {
            setError(data.message)
        }

        setCargando(false)
    }, [])

    useEffect(() => {
        let activo = true

        obtenerGrupos().then((data) => {
            if (!activo) return

            if (data.ok) {
                setGrupos(data.data.grupos)
                setError('')
            } else {
                setError(data.message)
            }

            setCargando(false)
        })

        return () => {
            activo = false
        }
    }, [])

    function handleChange(event) {
        const { name, value } = event.target
        setForm({ ...form, [name]: value })
    }

    async function handleCrear(event) {
        event.preventDefault()
        setErrorForm('')

        if (!form.nombre.trim()) {
            setErrorForm('Ingresá un nombre para el grupo')
            return
        }

        setGuardando(true)
        const data = await crearGrupo({
            nombre: form.nombre,
            descripcion: form.descripcion,
            moneda: form.moneda
        })
        setGuardando(false)

        if (!data.ok) {
            setErrorForm(data.message)
            return
        }

        setForm(FORM_INICIAL)
        setMostrarForm(false)
        navigate(`/cuentas-claras/${data.data.grupo._id}`)
    }

    async function handleEliminar(event, grupo) {
        event.stopPropagation()

        if (!window.confirm(`¿Eliminar el grupo "${grupo.nombre}"? Se borrarán también sus personas y todos sus gastos.`)) {
            return
        }

        const data = await eliminarGrupo(grupo._id)

        if (!data.ok) {
            setError(data.message)
            return
        }

        cargarGrupos()
    }

    async function handleConvertirEnEspacio(event, grupo) {
        event.stopPropagation()
        const data = await importarGrupoComoEspacio(grupo._id, 'otro')
        if (!data.ok) {
            setError(data.message)
            return
        }
        navigate(`/espacios/${data.data.espacio._id}`)
    }

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <div className="page-header">
                    <div>
                        <div className="title-with-info">
                            <h1 className="page-title">Cuentas Claras</h1>
                            <InfoTooltip etiqueta="Cómo funciona Cuentas Claras">
                                Dividí gastos en grupo sin vueltas: cargá quiénes participan (estén o no registrados en la app),
                                anotá quién pagó cada gasto y la app calcula cuánto debe cada uno y a quién pagarle.
                                También vas a ver estadísticas por categoría, por mes y por persona.
                            </InfoTooltip>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="btn btn-primary btn-lg"
                        onClick={() => setMostrarForm((valor) => !valor)}
                    >
                        {mostrarForm ? 'Cancelar' : '+ Nuevo grupo'}
                    </button>
                </div>

                {mostrarForm && (
                    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleCrear}>
                        <h2 className="card-title">Crear grupo de gastos</h2>
                        <p className="muted small" style={{ marginTop: 0 }}>
                            Al crear el grupo se te agrega automáticamente como primera persona. Después vas a poder sumar
                            a los demás integrantes desde la pestaña «Personas».
                        </p>

                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="grupo-nombre">Nombre del grupo</label>
                                <input
                                    className="input"
                                    id="grupo-nombre"
                                    name="nombre"
                                    placeholder="Ej: Viaje a Bariloche"
                                    value={form.nombre}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="grupo-moneda">Moneda</label>
                                <input
                                    className="input"
                                    id="grupo-moneda"
                                    name="moneda"
                                    list="monedas-sugeridas"
                                    maxLength={10}
                                    placeholder="ARS"
                                    value={form.moneda}
                                    onChange={handleChange}
                                />
                                <datalist id="monedas-sugeridas">
                                    {MONEDAS_SUGERIDAS.map((moneda) => (
                                        <option key={moneda} value={moneda} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="field field-full">
                                <label htmlFor="grupo-descripcion">Descripción (opcional)</label>
                                <input
                                    className="input"
                                    id="grupo-descripcion"
                                    name="descripcion"
                                    placeholder="Ej: Gastos del viaje de egresados"
                                    value={form.descripcion}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        {errorForm && <div className="alert alert-error mt-8">{errorForm}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={guardando}>
                                {guardando ? 'Creando...' : 'Crear grupo'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setMostrarForm(false)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                {error && <div className="alert alert-error mb-12">{error}</div>}

                {cargando && <div className="empty">Cargando grupos...</div>}

                {!cargando && grupos.length === 0 && (
                    <div className="empty">
                        <strong>Todavía no tenés grupos de gastos</strong>
                        Creá tu primer grupo con el botón «Nuevo grupo» para empezar a dividir gastos con amigos, pareja o
                        compañeros de viaje.
                    </div>
                )}

                {!cargando && grupos.length > 0 && (
                    <div className="grid grid-2 cuentas-claras-grid">
                        {grupos.map((grupo) => (
                            <article key={grupo._id} className="card lista-card">
                                <div className="lista-card-header">
                                    <div>
                                        <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                                            <span className={`badge ${grupo.rol === 'creador' ? 'badge-primary' : 'badge-info'}`}>
                                                {grupo.rol === 'creador' ? 'Creador' : 'Integrante'}
                                            </span>
                                            <span className="badge badge-neutral">{grupo.moneda}</span>
                                        </div>
                                        <h3>{grupo.nombre}</h3>
                                        {grupo.descripcion && <p className="muted small mb-0">{grupo.descripcion}</p>}
                                    </div>
                                    <span className="gasto-monto">{formatearMoneda(grupo.total_gastado, grupo.moneda)}</span>
                                </div>

                                <div className="stats-row">
                                    <div className="stat">
                                        <div className="stat-label">Personas</div>
                                        <div className="stat-value">{grupo.cantidad_personas}</div>
                                    </div>
                                    <div className="stat">
                                        <div className="stat-label">Gastos</div>
                                        <div className="stat-value">{grupo.cantidad_gastos}</div>
                                    </div>
                                    <div className="stat primary">
                                        <div className="stat-label">Total gastado</div>
                                        <div className="stat-value" style={{ fontSize: '1.05rem' }}>
                                            {formatearMoneda(grupo.total_gastado, grupo.moneda)}
                                        </div>
                                    </div>
                                </div>

                                <div className="small muted">
                                    Creado el {formatearFechaHora(grupo.fecha_creacion).split(',')[0] || '—'}
                                </div>

                                <div className="row row-between">
                                    <span className="small muted">
                                        {grupo.rol === 'creador'
                                            ? 'Como creador podés administrar personas, gastos y el grupo.'
                                            : 'Estás vinculado como integrante de este grupo.'}
                                    </span>
                                    <div className="row">
                                        <button
                                            type="button"
                                            className="btn btn-primary btn-sm"
                                            onClick={() => navigate(`/cuentas-claras/${grupo._id}`)}
                                        >
                                            Abrir grupo
                                        </button>
                                        {grupo.rol === 'creador' && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary btn-sm"
                                                    onClick={(event) => handleConvertirEnEspacio(event, grupo)}
                                                >
                                                    Pasar a Espacio
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-danger btn-sm"
                                                    onClick={(event) => handleEliminar(event, grupo)}
                                                >
                                                    Eliminar
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </main>
        </div>
    )
}
