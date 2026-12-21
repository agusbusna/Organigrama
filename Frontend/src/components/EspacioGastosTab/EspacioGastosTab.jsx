import { useCallback, useEffect, useState } from 'react'
import PersonaPill from '../PersonaPill/PersonaPill'
import {
    anularPagoEspacio,
    crearGastoEspacio,
    eliminarGastoEspacio,
    obtenerGastosEspacio,
    obtenerPagosEspacio,
    obtenerSaldosEspacio,
    registrarPagoEspacio
} from '../../services/espacioService'
import { fechaHoyInput, formatearFecha } from '../../utils/formato'
import { formatearCentavos, formatearSaldoCentavos } from '../../utils/espacios'
import './EspacioGastosTab.css'

const DIVISIONES = [
    { valor: 'equitativa', etiqueta: 'Partes iguales' },
    { valor: 'porcentaje', etiqueta: 'Porcentaje (%)' },
    { valor: 'partes', etiqueta: 'Por partes' },
    { valor: 'exacta', etiqueta: 'Montos exactos' }
]

export default function EspacioGastosTab({
    espacioId,
    participantes = [],
    categorias = [],
    miParticipanteId,
    esOrganizador = false,
    prefill = null,
    onLimpiarPrefill,
    onCambioResumen
}) {
    const [monedaVista, setMonedaVista] = useState('ARS')
    const [gastos, setGastos] = useState([])
    const [saldos, setSaldos] = useState(null)
    const [pagos, setPagos] = useState([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')

    /* Form gasto (inicializado desde prefill si vino de "Cargar como gasto") */
    const [mostrarForm, setMostrarForm] = useState(() => Boolean(prefill))
    const [form, setForm] = useState(() => ({
        concepto: prefill?.concepto || '',
        monto: '',
        moneda: 'ARS',
        categoria: categorias[0] || 'Otros',
        fecha: fechaHoyInput(),
        pagador_id: miParticipanteId || participantes[0]?._id || '',
        tipo_division: 'equitativa',
        nota: '',
        origen_lista_id: prefill?.origen_lista_id || null,
        origen_item_id: prefill?.origen_item_id || null
    }))
    const [seleccionados, setSeleccionados] = useState(() => participantes.map((p) => String(p._id)))
    const [valoresDiv, setValoresDiv] = useState({})
    const [guardando, setGuardando] = useState(false)

    /* Form pago */
    const [pagoDraft, setPagoDraft] = useState(null)
    const [guardandoPago, setGuardandoPago] = useState(false)

    const cargar = useCallback(async () => {
        const [gRes, sRes, pRes] = await Promise.all([
            obtenerGastosEspacio(espacioId),
            obtenerSaldosEspacio(espacioId),
            obtenerPagosEspacio(espacioId)
        ])

        if (gRes.ok) setGastos(gRes.data.gastos || [])
        if (sRes.ok) setSaldos(sRes.data.saldos_por_moneda || null)
        if (pRes.ok) setPagos(pRes.data.pagos || [])
        if (!gRes.ok) setError(gRes.message)
        setCargando(false)
    }, [espacioId])

    useEffect(() => {
        let activo = true
        Promise.all([
            obtenerGastosEspacio(espacioId),
            obtenerSaldosEspacio(espacioId),
            obtenerPagosEspacio(espacioId)
        ]).then(([gRes, sRes, pRes]) => {
            if (!activo) return
            if (gRes.ok) setGastos(gRes.data.gastos || [])
            if (sRes.ok) setSaldos(sRes.data.saldos_por_moneda || null)
            if (pRes.ok) setPagos(pRes.data.pagos || [])
            if (!gRes.ok) setError(gRes.message)
            setCargando(false)
        })
        return () => { activo = false }
    }, [espacioId])

    function cancelarForm() {
        setMostrarForm(false)
        if (onLimpiarPrefill) onLimpiarPrefill()
    }

    function abrirNuevoGasto() {
        setForm({
            concepto: '',
            monto: '',
            moneda: monedaVista,
            categoria: categorias[0] || 'Otros',
            fecha: fechaHoyInput(),
            pagador_id: miParticipanteId || participantes[0]?._id || '',
            tipo_division: 'equitativa',
            nota: '',
            origen_lista_id: null,
            origen_item_id: null
        })
        setSeleccionados(participantes.map((p) => String(p._id)))
        setValoresDiv({})
        setMostrarForm(true)
    }

    function toggleParticipante(id) {
        setSeleccionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    async function handleGuardarGasto(event) {
        event.preventDefault()
        setError('')
        setMensaje('')

        if (!form.concepto.trim()) {
            setError('Escribí el concepto del gasto')
            return
        }

        if (!form.monto.trim()) {
            setError('Ingresá el monto del gasto')
            return
        }

        if (seleccionados.length === 0) {
            setError('Elegí al menos un participante para dividir el gasto')
            return
        }

        let participantesPayload
        if (form.tipo_division === 'equitativa') {
            participantesPayload = seleccionados
        } else {
            participantesPayload = seleccionados.map((id) => {
                const raw = valoresDiv[id]
                if (form.tipo_division === 'porcentaje') return { fk_id_participante: id, porcentaje: raw }
                if (form.tipo_division === 'partes') return { fk_id_participante: id, partes: Number(raw) }
                return { fk_id_participante: id, monto: raw }
            })
        }

        setGuardando(true)
        const res = await crearGastoEspacio(espacioId, {
            concepto: form.concepto.trim(),
            monto: form.monto.trim(),
            moneda: form.moneda,
            categoria: form.categoria,
            fecha: form.fecha,
            pagador_id: form.pagador_id,
            tipo_division: form.tipo_division,
            participantes: participantesPayload,
            nota: form.nota,
            origen_lista_id: form.origen_lista_id,
            origen_item_id: form.origen_item_id
        })
        setGuardando(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        setMostrarForm(false)
        setMonedaVista(form.moneda)
        setMensaje('Gasto registrado correctamente.')
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    async function handleEliminarGasto(gasto) {
        if (!window.confirm(`¿Eliminar el gasto "${gasto.concepto}"?`)) return
        const res = await eliminarGastoEspacio(espacioId, gasto._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje('Gasto eliminado.')
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    function abrirPagoDesdeTransferencia(tr) {
        setPagoDraft({
            pagador_id: String(tr.deudor._id),
            receptor_id: String(tr.acreedor._id),
            deudor_nombre: tr.deudor.nombre,
            acreedor_nombre: tr.acreedor.nombre,
            moneda: tr.moneda,
            monto: (tr.monto_centavos / 100).toFixed(2),
            nota: ''
        })
    }

    function abrirPagoManual() {
        const primero = participantes[0]?._id || ''
        const segundo = participantes[1]?._id || primero
        setPagoDraft({
            pagador_id: String(miParticipanteId || primero),
            receptor_id: String(String(miParticipanteId) === String(primero) ? segundo : primero),
            moneda: monedaVista,
            monto: '',
            nota: ''
        })
    }

    async function handleRegistrarPago(event) {
        event.preventDefault()
        if (!pagoDraft) return
        setError('')
        setMensaje('')

        setGuardandoPago(true)
        const res = await registrarPagoEspacio(espacioId, {
            pagador_id: pagoDraft.pagador_id,
            receptor_id: pagoDraft.receptor_id,
            moneda: pagoDraft.moneda,
            monto: pagoDraft.monto,
            nota: pagoDraft.nota
        })
        setGuardandoPago(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        setPagoDraft(null)
        setMensaje('Pago registrado en el historial.')
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    async function handleAnularPago(pago) {
        if (!window.confirm('¿Anular este pago? Se va a conservar en el historial como anulado.')) return
        const res = await anularPagoEspacio(espacioId, pago._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje('Pago anulado.')
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    if (cargando) return <div className="empty">Cargando gastos y saldos...</div>

    const dataMoneda = saldos?.[monedaVista] || { total_gastado_centavos: 0, balances: [], transferencias_sugeridas: [] }
    const gastosMoneda = gastos.filter((g) => (g.moneda || 'ARS') === monedaVista)
    const pagosMoneda = pagos.filter((p) => (p.moneda || 'ARS') === monedaVista)

    return (
        <div className="stack" style={{ gap: 16 }}>
            <div className="row row-between">
                <div className="moneda-toggle" role="group" aria-label="Moneda">
                    <button
                        type="button"
                        className={`btn btn-sm ${monedaVista === 'ARS' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setMonedaVista('ARS')}
                    >
                        ARS ($)
                    </button>
                    <button
                        type="button"
                        className={`btn btn-sm ${monedaVista === 'USD' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setMonedaVista('USD')}
                    >
                        USD (US$)
                    </button>
                </div>

                <div className="row">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={abrirPagoManual}>
                        Registrar pago
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" onClick={abrirNuevoGasto}>
                        + Nuevo gasto
                    </button>
                </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {mensaje && <div className="alert alert-success">{mensaje}</div>}

            {mostrarForm && (
                <form className="card stack" onSubmit={handleGuardarGasto}>
                    <div className="row row-between">
                        <h3 className="card-title mb-0">
                            {form.origen_item_id ? 'Cargar ítem comprado como gasto' : 'Nuevo gasto'}
                        </h3>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={cancelarForm}>Cancelar</button>
                    </div>

                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="ge-concepto">Concepto</label>
                            <input
                                className="input"
                                id="ge-concepto"
                                placeholder="Ej: Supermercado, Cena, Nafta"
                                value={form.concepto}
                                onChange={(e) => setForm((p) => ({ ...p, concepto: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="ge-monto">Monto</label>
                            <input
                                className="input"
                                id="ge-monto"
                                inputMode="decimal"
                                placeholder="Ej: 40000 o 1500,50"
                                value={form.monto}
                                onChange={(e) => setForm((p) => ({ ...p, monto: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="ge-moneda">Moneda</label>
                            <select
                                className="select"
                                id="ge-moneda"
                                value={form.moneda}
                                onChange={(e) => setForm((p) => ({ ...p, moneda: e.target.value }))}
                            >
                                <option value="ARS">ARS (Pesos)</option>
                                <option value="USD">USD (Dólares)</option>
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="ge-pagador">Quién pagó</label>
                            <select
                                className="select"
                                id="ge-pagador"
                                value={form.pagador_id}
                                onChange={(e) => setForm((p) => ({ ...p, pagador_id: e.target.value }))}
                            >
                                {participantes.map((p) => (
                                    <option key={p._id} value={p._id}>{p.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="ge-categoria">Categoría</label>
                            <input
                                className="input"
                                id="ge-categoria"
                                list="cats-espacio"
                                value={form.categoria}
                                onChange={(e) => setForm((p) => ({ ...p, categoria: e.target.value }))}
                            />
                            <datalist id="cats-espacio">
                                {categorias.map((c) => <option key={c} value={c} />)}
                            </datalist>
                        </div>
                        <div className="field">
                            <label htmlFor="ge-fecha">Fecha</label>
                            <input
                                type="date"
                                className="input"
                                id="ge-fecha"
                                value={form.fecha}
                                onChange={(e) => setForm((p) => ({ ...p, fecha: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="field">
                        <label>Cómo se divide</label>
                        <div className="row" style={{ gap: 6 }}>
                            {DIVISIONES.map((d) => (
                                <button
                                    key={d.valor}
                                    type="button"
                                    className={`btn btn-sm ${form.tipo_division === d.valor ? 'btn-primary' : 'btn-secondary'}`}
                                    onClick={() => setForm((p) => ({ ...p, tipo_division: d.valor }))}
                                >
                                    {d.etiqueta}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="field">
                        <label>Entre quiénes</label>
                        <div className="stack-sm">
                            {participantes.map((p, idx) => {
                                const id = String(p._id)
                                const marcado = seleccionados.includes(id)
                                return (
                                    <div key={id} className="persona-row" style={{ padding: '8px 12px' }}>
                                        <label className="row" style={{ cursor: 'pointer', gap: 8 }}>
                                            <input
                                                type="checkbox"
                                                checked={marcado}
                                                onChange={() => toggleParticipante(id)}
                                            />
                                            <PersonaPill nombre={p.nombre} color={p.color} indice={idx} />
                                        </label>

                                        {marcado && form.tipo_division !== 'equitativa' && (
                                            <input
                                                className="input input-sm"
                                                style={{ width: 120 }}
                                                inputMode="decimal"
                                                placeholder={
                                                    form.tipo_division === 'porcentaje'
                                                        ? '%'
                                                        : form.tipo_division === 'partes'
                                                            ? 'partes'
                                                            : form.moneda
                                                }
                                                value={valoresDiv[id] || ''}
                                                onChange={(e) => setValoresDiv((prev) => ({ ...prev, [id]: e.target.value }))}
                                            />
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <div className="form-actions mt-0">
                        <button type="submit" className="btn btn-primary" disabled={guardando}>
                            {guardando ? 'Guardando...' : 'Guardar gasto'}
                        </button>
                    </div>
                </form>
            )}

            {pagoDraft && (
                <form className="card stack" onSubmit={handleRegistrarPago}>
                    <div className="row row-between">
                        <h3 className="card-title mb-0">Registrar pago ({pagoDraft.moneda})</h3>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPagoDraft(null)}>Cancelar</button>
                    </div>
                    <p className="muted tiny mt-0">Podés ingresar el total o un pago parcial. Queda guardado en el historial.</p>
                    <div className="form-grid">
                        <div className="field">
                            <label>Quién paga</label>
                            <select
                                className="select"
                                value={pagoDraft.pagador_id}
                                onChange={(e) => setPagoDraft((p) => ({ ...p, pagador_id: e.target.value }))}
                            >
                                {participantes.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}
                            </select>
                        </div>
                        <div className="field">
                            <label>Quién recibe</label>
                            <select
                                className="select"
                                value={pagoDraft.receptor_id}
                                onChange={(e) => setPagoDraft((p) => ({ ...p, receptor_id: e.target.value }))}
                            >
                                {participantes.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}
                            </select>
                        </div>
                        <div className="field">
                            <label>Monto ({pagoDraft.moneda})</label>
                            <input
                                className="input"
                                inputMode="decimal"
                                placeholder="Ej: 15000"
                                value={pagoDraft.monto}
                                onChange={(e) => setPagoDraft((p) => ({ ...p, monto: e.target.value }))}
                            />
                        </div>
                        <div className="field">
                            <label>Moneda</label>
                            <select
                                className="select"
                                value={pagoDraft.moneda}
                                onChange={(e) => setPagoDraft((p) => ({ ...p, moneda: e.target.value }))}
                            >
                                <option value="ARS">ARS</option>
                                <option value="USD">USD</option>
                            </select>
                        </div>
                        <div className="field field-full">
                            <label>Nota (opcional)</label>
                            <input
                                className="input"
                                placeholder="Ej: Transferencia Mercado Pago"
                                value={pagoDraft.nota}
                                onChange={(e) => setPagoDraft((p) => ({ ...p, nota: e.target.value }))}
                            />
                        </div>
                    </div>
                    <div className="form-actions mt-0">
                        <button type="submit" className="btn btn-primary btn-sm" disabled={guardandoPago}>
                            {guardandoPago ? 'Registrando...' : 'Confirmar pago'}
                        </button>
                    </div>
                </form>
            )}

            {/* Transferencias sugeridas */}
            <div className="card">
                <div className="row row-between mb-12">
                    <h3 className="card-title mb-0">Quién le debe a quién ({monedaVista})</h3>
                    <span className="muted small">
                        Total gastado: <strong>{formatearCentavos(dataMoneda.total_gastado_centavos, monedaVista)}</strong>
                    </span>
                </div>

                {dataMoneda.transferencias_sugeridas.length === 0 ? (
                    <p className="muted small mb-0">Están todos a mano en {monedaVista}.</p>
                ) : (
                    <div className="stack-sm">
                        {dataMoneda.transferencias_sugeridas.map((tr, idx) => (
                            <div key={idx} className="persona-row">
                                <div className="row" style={{ gap: 6 }}>
                                    <PersonaPill nombre={tr.deudor.nombre} color={tr.deudor.color} indice={idx} />
                                    <span className="small muted">le paga</span>
                                    <strong className="small">{formatearCentavos(tr.monto_centavos, monedaVista)}</strong>
                                    <span className="small muted">a</span>
                                    <PersonaPill nombre={tr.acreedor.nombre} color={tr.acreedor.color} indice={idx + 1} />
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => abrirPagoDesdeTransferencia(tr)}
                                >
                                    Registrar pago
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                <hr className="divider" />
                <div className="stats-row">
                    {dataMoneda.balances.map((b) => (
                        <div
                            key={String(b.persona._id)}
                            className={`stat ${b.balance_centavos > 0 ? 'success' : b.balance_centavos < 0 ? 'danger' : ''}`}
                        >
                            <div className="stat-label">{b.persona.nombre}</div>
                            <div className="stat-value" style={{ fontSize: '1.05rem' }}>
                                {formatearSaldoCentavos(b.balance_centavos, monedaVista)}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Lista de gastos */}
            <div className="card">
                <h3 className="card-title">Gastos en {monedaVista} ({gastosMoneda.length})</h3>
                {gastosMoneda.length === 0 ? (
                    <p className="muted small mb-0">Todavía no hay gastos en {monedaVista}.</p>
                ) : (
                    <div className="stack-sm">
                        {gastosMoneda.map((g) => (
                            <div key={g._id} className="persona-row">
                                <div>
                                    <div className="row" style={{ gap: 6 }}>
                                        <span className="strong small">{g.concepto}</span>
                                        <span className="badge badge-neutral">{g.categoria}</span>
                                        <span className="badge badge-info">{g.tipo_division}</span>
                                    </div>
                                    <div className="tiny muted">
                                        Pagó <strong>{g.fk_id_pagador?.nombre || 'Persona'}</strong> · {formatearFecha(g.fecha)} · {g.participantes?.length || 0} part.
                                    </div>
                                </div>
                                <div className="row" style={{ gap: 8 }}>
                                    <span className="gasto-monto">{formatearCentavos(g.monto_centavos, g.moneda)}</span>
                                    {(esOrganizador || String(g.fk_id_creador_participante) === String(miParticipanteId)) && (
                                        <button
                                            type="button"
                                            className="btn btn-ghost btn-sm"
                                            style={{ color: 'var(--danger)' }}
                                            onClick={() => handleEliminarGasto(g)}
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Historial de pagos */}
            <div className="card">
                <h3 className="card-title">Historial de pagos ({pagosMoneda.length})</h3>
                {pagosMoneda.length === 0 ? (
                    <p className="muted small mb-0">Todavía no se registraron pagos en {monedaVista}.</p>
                ) : (
                    <div className="stack-sm">
                        {pagosMoneda.map((p) => (
                            <div key={p._id} className={`persona-row${p.anulado ? ' pago-anulado' : ''}`}>
                                <div>
                                    <div className="row" style={{ gap: 6 }}>
                                        <span className="small">
                                            <strong>{p.fk_id_pagador?.nombre || 'Persona'}</strong> le pagó{' '}
                                            <strong>{formatearCentavos(p.monto_centavos, p.moneda)}</strong> a{' '}
                                            <strong>{p.fk_id_receptor?.nombre || 'Persona'}</strong>
                                        </span>
                                        {p.anulado && <span className="badge badge-danger">Anulado</span>}
                                    </div>
                                    <div className="tiny muted">
                                        {formatearFecha(p.fecha)}{p.nota ? ` · ${p.nota}` : ''}
                                    </div>
                                </div>
                                {esOrganizador && !p.anulado && (
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        onClick={() => handleAnularPago(p)}
                                    >
                                        Anular
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
