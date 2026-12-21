import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import PersonaPill from '../../components/PersonaPill/PersonaPill'
import SelectorColor from '../../components/SelectorColor/SelectorColor'
import EspacioListasTab from '../../components/EspacioListasTab/EspacioListasTab'
import EspacioGastosTab from '../../components/EspacioGastosTab/EspacioGastosTab'
import EspacioRecurrentesTab from '../../components/EspacioRecurrentesTab/EspacioRecurrentesTab'
import { useAuth } from '../../Context/AuthContext'
import {
    actualizarEspacio,
    actualizarParticipante,
    agregarParticipante,
    crearInvitacion,
    eliminarParticipante,
    obtenerEspacio,
    obtenerInvitaciones,
    revocarInvitacion
} from '../../services/espacioService'
import { formatearFecha, formatearFechaHora } from '../../utils/formato'
import {
    formatearCentavos,
    formatearSaldoCentavos,
    infoTipoEspacio
} from '../../utils/espacios'
import './EspacioDetalleScreen.css'

export default function EspacioDetalleScreen() {
    const { espacioId } = useParams()
    const { esInvitado } = useAuth()

    const [espacio, setEspacio] = useState(null)
    const [participantes, setParticipantes] = useState([])
    const [resumen, setResumen] = useState(null)
    const [invitaciones, setInvitaciones] = useState([])

    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [tab, setTab] = useState('resumen')
    const [gastoPrefill, setGastoPrefill] = useState(null)

    /* Formulario nuevo participante */
    const [formPart, setFormPart] = useState({ nombre: '', email: '', rol: 'participante' })
    const [errorPart, setErrorPart] = useState('')
    const [agregandoPart, setAgregandoPart] = useState(false)

    /* Invitaciones */
    const [etiquetaInv, setEtiquetaInv] = useState('')
    const [linkGenerado, setLinkGenerado] = useState('')
    const [creandoInv, setCreandoInv] = useState(false)

    /* Edicion basica del espacio */
    const [editando, setEditando] = useState(false)
    const [formEspacio, setFormEspacio] = useState({ nombre: '', fecha_inicio: '', fecha_fin: '', categorias: '' })

    const cargar = useCallback(async () => {
        const res = await obtenerEspacio(espacioId)
        if (!res.ok) {
            setError(res.message)
            setCargando(false)
            return
        }

        setEspacio(res.data.espacio)
        setParticipantes(res.data.participantes || [])
        setResumen(res.data.resumen || null)
        setError('')
        setCargando(false)

        if (res.data.espacio.mi_rol === 'organizador') {
            const invRes = await obtenerInvitaciones(espacioId)
            if (invRes.ok) setInvitaciones(invRes.data.invitaciones || [])
        }
    }, [espacioId])

    useEffect(() => {
        let activo = true
        obtenerEspacio(espacioId).then(async (res) => {
            if (!activo) return
            if (!res.ok) {
                setError(res.message)
                setCargando(false)
                return
            }
            setEspacio(res.data.espacio)
            setParticipantes(res.data.participantes || [])
            setResumen(res.data.resumen || null)
            setError('')
            setCargando(false)

            if (res.data.espacio.mi_rol === 'organizador') {
                const invRes = await obtenerInvitaciones(espacioId)
                if (activo && invRes.ok) setInvitaciones(invRes.data.invitaciones || [])
            }
        })
        return () => { activo = false }
    }, [espacioId])

    function limpiarAvisos() {
        setError('')
        setMensaje('')
    }

    async function handleAgregarParticipante(event) {
        event.preventDefault()
        limpiarAvisos()
        setErrorPart('')

        if (!formPart.nombre.trim() && !formPart.email.trim()) {
            setErrorPart('Ingresá al menos el nombre del participante')
            return
        }

        setAgregandoPart(true)
        const res = await agregarParticipante(espacioId, {
            nombre: formPart.nombre.trim(),
            email: formPart.email.trim() || undefined,
            rol: formPart.rol
        })
        setAgregandoPart(false)

        if (!res.ok) {
            setErrorPart(res.message)
            return
        }

        setFormPart({ nombre: '', email: '', rol: 'participante' })
        setMensaje(res.message)
        cargar()
    }

    async function handleCambiarRol(p, nuevoRol) {
        limpiarAvisos()
        const res = await actualizarParticipante(espacioId, p._id, { rol: nuevoRol })
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje(`Rol de ${p.nombre} actualizado a ${nuevoRol}.`)
        cargar()
    }

    async function handleCambiarColor(p, color) {
        limpiarAvisos()
        const res = await actualizarParticipante(espacioId, p._id, { color })
        if (!res.ok) {
            setError(res.message)
            return
        }
        setParticipantes((prev) => prev.map((x) => (x._id === p._id ? res.data.participante : x)))
    }

    async function handleEliminarParticipante(p) {
        limpiarAvisos()
        if (!window.confirm(`¿Dar de baja a ${p.nombre} del espacio? Si tiene saldo pendiente no se va a poder eliminar.`)) {
            return
        }
        const res = await eliminarParticipante(espacioId, p._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje(res.message)
        cargar()
    }

    async function handleCrearInvitacion(event) {
        event.preventDefault()
        limpiarAvisos()
        setCreandoInv(true)
        const res = await crearInvitacion(espacioId, { etiqueta: etiquetaInv })
        setCreandoInv(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        const urlCompleta = `${window.location.origin}${res.data.ruta}`
        setLinkGenerado(urlCompleta)
        setEtiquetaInv('')
        setMensaje('Link generado. Copialo y compartilo con quien quieras invitar.')
        cargar()
    }

    async function handleCopiarLink(texto) {
        try {
            await navigator.clipboard.writeText(texto)
            setMensaje('¡Link copiado al portapapeles!')
        } catch {
            setMensaje('Copiá el link manualmente desde el campo.')
        }
    }

    async function handleRevocarInvitacion(inv) {
        limpiarAvisos()
        if (!window.confirm('¿Revocar este link? Quien haya entrado como invitado con él perderá el acceso.')) {
            return
        }
        const res = await revocarInvitacion(espacioId, inv._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje(res.message)
        cargar()
    }

    function abrirEdicion() {
        setFormEspacio({
            nombre: espacio.nombre,
            fecha_inicio: espacio.fecha_inicio ? new Date(espacio.fecha_inicio).toISOString().slice(0, 10) : '',
            fecha_fin: espacio.fecha_fin ? new Date(espacio.fecha_fin).toISOString().slice(0, 10) : '',
            categorias: (espacio.categorias_gasto || []).join(', ')
        })
        setEditando(true)
    }

    async function handleGuardarEdicion(event) {
        event.preventDefault()
        limpiarAvisos()
        const categorias_gasto = formEspacio.categorias
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)

        const res = await actualizarEspacio(espacioId, {
            nombre: formEspacio.nombre,
            fecha_inicio: formEspacio.fecha_inicio || null,
            fecha_fin: formEspacio.fecha_fin || null,
            categorias_gasto
        })

        if (!res.ok) {
            setError(res.message)
            return
        }

        setEditando(false)
        setMensaje('Espacio actualizado.')
        cargar()
    }

    if (cargando) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page"><div className="empty">Cargando espacio...</div></main>
            </div>
        )
    }

    if (!espacio) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    {!esInvitado && <Link to="/espacios" className="back-link">← Volver a Espacios</Link>}
                    <div className="alert alert-error">{error || 'No se pudo abrir el espacio'}</div>
                </main>
            </div>
        )
    }

    const info = infoTipoEspacio(espacio.tipo)
    const esOrganizador = espacio.mi_rol === 'organizador'
    const esConvivencia = espacio.tipo === 'convivencia'
    const saldoArs = resumen?.mi_saldo_centavos?.ARS || 0
    const saldoUsd = resumen?.mi_saldo_centavos?.USD || 0
    const totalArs = resumen?.saldos_por_moneda?.ARS?.total_gastado_centavos || 0
    const totalUsd = resumen?.saldos_por_moneda?.USD?.total_gastado_centavos || 0

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                {!esInvitado && <Link to="/espacios" className="back-link">← Volver a Espacios</Link>}

                {esInvitado && (
                    <div className="alert alert-info mb-12">
                        Estás viendo este espacio como invitado sin cuenta.{' '}
                        <Link to="/register" className="strong">Creá tu cuenta</Link> o{' '}
                        <Link to="/login" className="strong">iniciá sesión</Link> para conservar todos tus ítems y gastos.
                    </div>
                )}

                <div className="page-header">
                    <div>
                        <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                            <span className={`badge ${info.badge}`}>{info.etiqueta}</span>
                            <span className={`badge ${esOrganizador ? 'badge-primary' : 'badge-neutral'}`}>
                                {esOrganizador ? 'Organizador' : 'Participante'}
                            </span>
                        </div>
                        <h1 className="page-title">{espacio.nombre}</h1>
                        {(espacio.fecha_inicio || espacio.fecha_fin) && (
                            <p className="muted small mb-0 mt-8">
                                {espacio.fecha_inicio ? formatearFecha(espacio.fecha_inicio) : 'Sin inicio'}
                                {' → '}
                                {espacio.fecha_fin ? formatearFecha(espacio.fecha_fin) : 'Sin fin'}
                            </p>
                        )}
                    </div>
                    {esOrganizador && !editando && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={abrirEdicion}>
                            Editar espacio
                        </button>
                    )}
                </div>

                {editando && (
                    <form className="card mb-12" onSubmit={handleGuardarEdicion}>
                        <h2 className="card-title">Editar espacio</h2>
                        <div className="form-grid">
                            <div className="field field-full">
                                <label>Nombre</label>
                                <input
                                    className="input"
                                    value={formEspacio.nombre}
                                    onChange={(e) => setFormEspacio((p) => ({ ...p, nombre: e.target.value }))}
                                />
                            </div>
                            <div className="field">
                                <label>Fecha inicio</label>
                                <input
                                    type="date"
                                    className="input"
                                    value={formEspacio.fecha_inicio}
                                    onChange={(e) => setFormEspacio((p) => ({ ...p, fecha_inicio: e.target.value }))}
                                />
                            </div>
                            <div className="field">
                                <label>Fecha fin</label>
                                <input
                                    type="date"
                                    className="input"
                                    value={formEspacio.fecha_fin}
                                    onChange={(e) => setFormEspacio((p) => ({ ...p, fecha_fin: e.target.value }))}
                                />
                            </div>
                            <div className="field field-full">
                                <label>Categorías de gasto (separadas por coma)</label>
                                <input
                                    className="input"
                                    value={formEspacio.categorias}
                                    onChange={(e) => setFormEspacio((p) => ({ ...p, categorias: e.target.value }))}
                                />
                            </div>
                        </div>
                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary btn-sm">Guardar cambios</button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditando(false)}>Cancelar</button>
                        </div>
                    </form>
                )}

                {error && <div className="alert alert-error mb-12">{error}</div>}
                {mensaje && <div className="alert alert-success mb-12">{mensaje}</div>}

                <div className="tabs" role="tablist">
                    <button type="button" className={`tab${tab === 'resumen' ? ' active' : ''}`} onClick={() => setTab('resumen')}>
                        Resumen
                    </button>
                    <button type="button" className={`tab${tab === 'listas' ? ' active' : ''}`} onClick={() => setTab('listas')}>
                        Listas
                        <span className="tab-count">{resumen?.cantidad_listas ?? 0}</span>
                    </button>
                    <button type="button" className={`tab${tab === 'gastos' ? ' active' : ''}`} onClick={() => setTab('gastos')}>
                        Gastos
                    </button>
                    {esConvivencia && (
                        <button type="button" className={`tab${tab === 'recurrentes' ? ' active' : ''}`} onClick={() => setTab('recurrentes')}>
                            Recurrentes
                        </button>
                    )}
                    <button type="button" className={`tab${tab === 'participantes' ? ' active' : ''}`} onClick={() => setTab('participantes')}>
                        Participantes
                        <span className="tab-count">{participantes.length}</span>
                    </button>
                </div>

                {tab === 'resumen' && (
                    <div className="stack" style={{ gap: 16 }}>
                        <div className="stats-row">
                            <div className="stat">
                                <div className="stat-label">Pendientes</div>
                                <div className="stat-value">{resumen?.items_pendientes ?? 0}</div>
                            </div>
                            <div className="stat primary">
                                <div className="stat-label">Lo mío</div>
                                <div className="stat-value">{resumen?.items_asignados_a_mi ?? 0}</div>
                            </div>
                            <div className={`stat ${saldoArs > 0 ? 'success' : saldoArs < 0 ? 'danger' : ''}`}>
                                <div className="stat-label">Mi saldo ARS</div>
                                <div className="stat-value" style={{ fontSize: '1.1rem' }}>
                                    {formatearSaldoCentavos(saldoArs, 'ARS')}
                                </div>
                            </div>
                            <div className={`stat ${saldoUsd > 0 ? 'success' : saldoUsd < 0 ? 'danger' : ''}`}>
                                <div className="stat-label">Mi saldo USD</div>
                                <div className="stat-value" style={{ fontSize: '1.1rem' }}>
                                    {formatearSaldoCentavos(saldoUsd, 'USD')}
                                </div>
                            </div>
                        </div>

                        <div className="card">
                            <h2 className="card-title">Estado del espacio</h2>
                            <div className="grid grid-2">
                                <div>
                                    <p className="muted small mb-0">Total gastado ARS</p>
                                    <p className="strong" style={{ margin: '2px 0 0', fontSize: '1.15rem' }}>
                                        {formatearCentavos(totalArs, 'ARS')}
                                    </p>
                                </div>
                                <div>
                                    <p className="muted small mb-0">Total gastado USD</p>
                                    <p className="strong" style={{ margin: '2px 0 0', fontSize: '1.15rem' }}>
                                        {formatearCentavos(totalUsd, 'USD')}
                                    </p>
                                </div>
                            </div>
                            <hr className="divider" />
                            <div className="row">
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTab('listas')}>
                                    Ver listas
                                </button>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('gastos')}>
                                    Ver gastos y saldos
                                </button>
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('participantes')}>
                                    Gestionar participantes
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'listas' && (
                    <EspacioListasTab
                        espacioId={espacioId}
                        participantes={participantes}
                        miParticipanteId={espacio.mi_participante_id}
                        esOrganizador={esOrganizador}
                        esInvitado={esInvitado}
                        onCargarComoGasto={(item, lista) => {
                            setGastoPrefill({
                                concepto: item.nombre,
                                origen_lista_id: lista._id,
                                origen_item_id: item._id
                            })
                            setTab('gastos')
                        }}
                        onCambioResumen={cargar}
                    />
                )}

                {tab === 'gastos' && (
                    <EspacioGastosTab
                        key={gastoPrefill?.origen_item_id || 'gastos'}
                        espacioId={espacioId}
                        participantes={participantes}
                        categorias={espacio.categorias_gasto || []}
                        miParticipanteId={espacio.mi_participante_id}
                        esOrganizador={esOrganizador}
                        prefill={gastoPrefill}
                        onLimpiarPrefill={() => setGastoPrefill(null)}
                        onCambioResumen={cargar}
                    />
                )}

                {tab === 'recurrentes' && esConvivencia && (
                    <EspacioRecurrentesTab
                        espacioId={espacioId}
                        participantes={participantes}
                        esOrganizador={esOrganizador}
                        onCambioResumen={cargar}
                    />
                )}

                {tab === 'participantes' && (
                    <div className="stack" style={{ gap: 16 }}>
                        <div className="card">
                            <h2 className="card-title">Participantes ({participantes.length})</h2>
                            <div className="stack-sm">
                                {participantes.map((p, idx) => {
                                    const esYo = String(p._id) === String(espacio.mi_participante_id)
                                    return (
                                        <div key={p._id} className="persona-row">
                                            <div className="row" style={{ gap: 10 }}>
                                                <PersonaPill nombre={p.nombre} color={p.color} indice={idx} />
                                                <div>
                                                    <div className="row" style={{ gap: 6 }}>
                                                        <span className={`badge ${p.rol === 'organizador' ? 'badge-primary' : 'badge-neutral'}`}>
                                                            {p.rol === 'organizador' ? 'Organizador' : 'Participante'}
                                                        </span>
                                                        {p.fk_id_usuario
                                                            ? <span className="badge badge-success">Con cuenta</span>
                                                            : <span className="badge badge-warning">Invitado</span>}
                                                        {esYo && <span className="badge badge-info">Vos</span>}
                                                    </div>
                                                    {p.email && <div className="tiny muted">{p.email}</div>}
                                                </div>
                                            </div>

                                            {esOrganizador && (
                                                <div className="row" style={{ gap: 6 }}>
                                                    <SelectorColor
                                                        color={p.color}
                                                        onChange={(c) => handleCambiarColor(p, c)}
                                                        titulo={`Color de ${p.nombre}`}
                                                    />
                                                    <select
                                                        className="select input-sm"
                                                        style={{ width: 'auto' }}
                                                        value={p.rol}
                                                        onChange={(e) => handleCambiarRol(p, e.target.value)}
                                                        aria-label={`Rol de ${p.nombre}`}
                                                    >
                                                        <option value="participante">Participante</option>
                                                        <option value="organizador">Organizador</option>
                                                    </select>
                                                    <button
                                                        type="button"
                                                        className="btn btn-danger btn-sm"
                                                        onClick={() => handleEliminarParticipante(p)}
                                                    >
                                                        Quitar
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>

                        {esOrganizador && (
                            <form className="card" onSubmit={handleAgregarParticipante}>
                                <h2 className="card-title">Sumar participante</h2>
                                <p className="muted small mt-0">
                                    Podés agregar solo un nombre (invitado sin cuenta) o sumar su email si ya usa Organigrama.
                                </p>
                                <div className="form-grid">
                                    <div className="field">
                                        <label htmlFor="part-nombre">Nombre</label>
                                        <input
                                            className="input"
                                            id="part-nombre"
                                            placeholder="Ej: Caro"
                                            value={formPart.nombre}
                                            onChange={(e) => setFormPart((p) => ({ ...p, nombre: e.target.value }))}
                                        />
                                    </div>
                                    <div className="field">
                                        <label htmlFor="part-email">Email (opcional)</label>
                                        <input
                                            type="email"
                                            className="input"
                                            id="part-email"
                                            placeholder="caro@mail.com"
                                            value={formPart.email}
                                            onChange={(e) => setFormPart((p) => ({ ...p, email: e.target.value }))}
                                        />
                                    </div>
                                    <div className="field">
                                        <label htmlFor="part-rol">Rol</label>
                                        <select
                                            className="select"
                                            id="part-rol"
                                            value={formPart.rol}
                                            onChange={(e) => setFormPart((p) => ({ ...p, rol: e.target.value }))}
                                        >
                                            <option value="participante">Participante</option>
                                            <option value="organizador">Organizador</option>
                                        </select>
                                    </div>
                                </div>
                                {errorPart && <div className="alert alert-error mt-8">{errorPart}</div>}
                                <div className="form-actions">
                                    <button type="submit" className="btn btn-primary" disabled={agregandoPart}>
                                        {agregandoPart ? 'Agregando...' : '+ Sumar participante'}
                                    </button>
                                </div>
                            </form>
                        )}

                        {esOrganizador && !esInvitado && (
                            <div className="card">
                                <h2 className="card-title">Links de invitación</h2>
                                <p className="muted small mt-0">
                                    Quien entre por un link accede solo a este Espacio (sin necesitar cuenta). Podés revocar el link cuando quieras.
                                </p>

                                <form className="row mb-12" onSubmit={handleCrearInvitacion}>
                                    <input
                                        className="input input-sm"
                                        style={{ flex: '1 1 200px' }}
                                        placeholder="Etiqueta opcional (ej: Grupo de WhatsApp)"
                                        value={etiquetaInv}
                                        onChange={(e) => setEtiquetaInv(e.target.value)}
                                    />
                                    <button type="submit" className="btn btn-primary btn-sm" disabled={creandoInv}>
                                        {creandoInv ? 'Generando...' : '+ Generar link'}
                                    </button>
                                </form>

                                {linkGenerado && (
                                    <div className="alert alert-success mb-12">
                                        <div className="strong tiny mb-12" style={{ marginBottom: 4 }}>Link listo para compartir:</div>
                                        <div className="row">
                                            <input className="input input-sm" style={{ flex: 1 }} readOnly value={linkGenerado} />
                                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCopiarLink(linkGenerado)}>
                                                Copiar
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {invitaciones.length === 0 ? (
                                    <p className="muted small mb-0">Todavía no generaste links de invitación.</p>
                                ) : (
                                    <div className="stack-sm">
                                        {invitaciones.map((inv) => (
                                            <div key={inv._id} className="persona-row">
                                                <div>
                                                    <div className="row" style={{ gap: 6 }}>
                                                        <span className="strong small">{inv.etiqueta || 'Invitación general'}</span>
                                                        {inv.revocada
                                                            ? <span className="badge badge-danger">Revocado</span>
                                                            : <span className="badge badge-success">Activo</span>}
                                                    </div>
                                                    <div className="tiny muted">
                                                        Creado el {formatearFechaHora(inv.fecha_creacion)} · {inv.usos || 0} ingreso(s)
                                                    </div>
                                                </div>
                                                {!inv.revocada && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-danger btn-sm"
                                                        onClick={() => handleRevocarInvitacion(inv)}
                                                    >
                                                        Revocar
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    )
}
