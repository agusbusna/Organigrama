import { useCallback, useEffect, useState } from 'react'
import {
    cargarRecurrenteEnPeriodo,
    crearRecurrenteEspacio,
    eliminarRecurrenteEspacio,
    obtenerRecurrentesEspacio,
    obtenerResumenMensualEspacio
} from '../../services/espacioService'
import { formatearCentavos, formatearSaldoCentavos } from '../../utils/espacios'

function periodoActual() {
    const hoy = new Date()
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`
}

export default function EspacioRecurrentesTab({
    espacioId,
    participantes = [],
    esOrganizador = false,
    onCambioResumen
}) {
    const [periodo, setPeriodo] = useState(periodoActual())
    const [recurrentes, setRecurrentes] = useState([])
    const [resumen, setResumen] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')

    const [form, setForm] = useState({
        concepto: '',
        categoria: 'Servicios',
        moneda: 'ARS',
        monto: '',
        dia_vencimiento: ''
    })
    const [montosMes, setMontosMes] = useState({})
    const [creando, setCreando] = useState(false)

    const cargar = useCallback(async () => {
        const [recRes, sumRes] = await Promise.all([
            obtenerRecurrentesEspacio(espacioId, periodo),
            obtenerResumenMensualEspacio(espacioId, periodo)
        ])

        if (recRes.ok) {
            const lista = recRes.data.recurrentes || []
            setRecurrentes(lista)
            setMontosMes((prev) => {
                const next = { ...prev }
                lista.forEach((r) => {
                    if (next[r._id] === undefined) {
                        next[r._id] = (r.monto_centavos_base / 100).toFixed(2)
                    }
                })
                return next
            })
        } else {
            setError(recRes.message)
        }

        if (sumRes.ok) setResumen(sumRes.data)
        setCargando(false)
    }, [espacioId, periodo])

    useEffect(() => {
        let activo = true
        Promise.all([
            obtenerRecurrentesEspacio(espacioId, periodo),
            obtenerResumenMensualEspacio(espacioId, periodo)
        ]).then(([recRes, sumRes]) => {
            if (!activo) return
            if (recRes.ok) {
                const lista = recRes.data.recurrentes || []
                setRecurrentes(lista)
                const mapa = {}
                lista.forEach((r) => {
                    mapa[r._id] = (r.monto_centavos_base / 100).toFixed(2)
                })
                setMontosMes(mapa)
            } else {
                setError(recRes.message)
            }
            if (sumRes.ok) setResumen(sumRes.data)
            setCargando(false)
        })
        return () => { activo = false }
    }, [espacioId, periodo])

    async function handleCrear(event) {
        event.preventDefault()
        setError('')
        setMensaje('')
        if (!form.concepto.trim() || !form.monto.trim()) {
            setError('Completá concepto y monto base')
            return
        }

        setCreando(true)
        const res = await crearRecurrenteEspacio(espacioId, {
            concepto: form.concepto.trim(),
            categoria: form.categoria,
            moneda: form.moneda,
            monto: form.monto,
            dia_vencimiento: form.dia_vencimiento ? Number(form.dia_vencimiento) : undefined
        })
        setCreando(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        setForm({ concepto: '', categoria: 'Servicios', moneda: 'ARS', monto: '', dia_vencimiento: '' })
        setMensaje('Gasto recurrente creado.')
        await cargar()
    }

    async function handleCargarMes(rec) {
        setError('')
        setMensaje('')
        const res = await cargarRecurrenteEnPeriodo(espacioId, rec._id, {
            periodo,
            monto: montosMes[rec._id]
        })
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje(res.message)
        await cargar()
        if (onCambioResumen) onCambioResumen()
    }

    async function handleEliminar(rec) {
        if (!window.confirm(`¿Dar de baja "${rec.concepto}"? Los meses ya cargados se conservan.`)) return
        const res = await eliminarRecurrenteEspacio(espacioId, rec._id)
        if (!res.ok) {
            setError(res.message)
            return
        }
        setMensaje(res.message)
        await cargar()
    }

    if (cargando) return <div className="empty">Cargando recurrentes...</div>

    const arsMes = resumen?.ARS
    const usdMes = resumen?.USD

    return (
        <div className="stack" style={{ gap: 16 }}>
            <div className="row row-between">
                <div className="row" style={{ gap: 8 }}>
                    <label htmlFor="rec-periodo" className="small strong">Mes:</label>
                    <input
                        type="month"
                        id="rec-periodo"
                        className="input input-sm"
                        style={{ width: 'auto' }}
                        value={periodo}
                        onChange={(e) => {
                            if (e.target.value) setPeriodo(e.target.value)
                        }}
                    />
                </div>
                <span className="tiny muted">Lo que no se salda pasa automáticamente al mes siguiente.</span>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {mensaje && <div className="alert alert-success">{mensaje}</div>}

            {arsMes && (
                <div className="card">
                    <h3 className="card-title">Resumen de {periodo} (ARS)</h3>
                    <p className="muted small mt-0">
                        Gastado en el mes: <strong>{formatearCentavos(arsMes.total_mes_centavos, 'ARS')}</strong> ({arsMes.cantidad_gastos_mes} gasto(s))
                    </p>
                    <div className="stack-sm">
                        {arsMes.balances.map((b) => (
                            <div key={String(b.persona._id)} className="persona-row">
                                <span className="strong small">{b.persona.nombre}</span>
                                <div className="row" style={{ gap: 10 }}>
                                    <span className="tiny muted">
                                        Arrastre anterior: {formatearSaldoCentavos(b.saldo_inicial_centavos, 'ARS')}
                                    </span>
                                    <span className={`badge ${b.balance_centavos > 0 ? 'badge-success' : b.balance_centavos < 0 ? 'badge-danger' : 'badge-neutral'}`}>
                                        Saldo fin de mes: {formatearSaldoCentavos(b.balance_centavos, 'ARS')}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {usdMes && (usdMes.total_mes_centavos > 0 || usdMes.balances.some((b) => b.balance_centavos !== 0)) && (
                <div className="card">
                    <h3 className="card-title">Resumen de {periodo} (USD)</h3>
                    <p className="muted small mt-0">
                        Gastado en el mes: <strong>{formatearCentavos(usdMes.total_mes_centavos, 'USD')}</strong>
                    </p>
                    <div className="stack-sm">
                        {usdMes.balances.map((b) => (
                            <div key={String(b.persona._id)} className="persona-row">
                                <span className="strong small">{b.persona.nombre}</span>
                                <div className="row" style={{ gap: 10 }}>
                                    <span className="tiny muted">
                                        Arrastre anterior: {formatearSaldoCentavos(b.saldo_inicial_centavos, 'USD')}
                                    </span>
                                    <span className={`badge ${b.balance_centavos > 0 ? 'badge-success' : b.balance_centavos < 0 ? 'badge-danger' : 'badge-neutral'}`}>
                                        Saldo: {formatearSaldoCentavos(b.balance_centavos, 'USD')}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="card">
                <h3 className="card-title">Gastos recurrentes (alquiler, expensas, servicios)</h3>
                {recurrentes.length === 0 ? (
                    <p className="muted small mb-0">Todavía no cargaste gastos recurrentes.</p>
                ) : (
                    <div className="stack-sm">
                        {recurrentes.map((r) => (
                            <div key={r._id} className="persona-row">
                                <div>
                                    <div className="row" style={{ gap: 6 }}>
                                        <span className="strong small">{r.concepto}</span>
                                        <span className="badge badge-neutral">{r.categoria}</span>
                                        <span className="badge badge-info">{r.moneda}</span>
                                        {r.cargado_en_periodo && <span className="badge badge-success">Cargado en {periodo}</span>}
                                    </div>
                                    <div className="tiny muted">
                                        Base: {formatearCentavos(r.monto_centavos_base, r.moneda)}
                                        {r.dia_vencimiento ? ` · Vence día ${r.dia_vencimiento}` : ''}
                                        {participantes.length > 0 ? ` · Se divide entre ${participantes.length}` : ''}
                                    </div>
                                </div>
                                <div className="row" style={{ gap: 6 }}>
                                    <input
                                        className="input input-sm"
                                        style={{ width: 110 }}
                                        inputMode="decimal"
                                        aria-label={`Monto de ${r.concepto} para ${periodo}`}
                                        value={montosMes[r._id] ?? ''}
                                        onChange={(e) => setMontosMes((prev) => ({ ...prev, [r._id]: e.target.value }))}
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-sm"
                                        onClick={() => handleCargarMes(r)}
                                    >
                                        {r.cargado_en_periodo ? 'Cargar otro' : `Cargar en ${periodo}`}
                                    </button>
                                    {esOrganizador && (
                                        <button
                                            type="button"
                                            className="btn btn-ghost btn-sm"
                                            style={{ color: 'var(--danger)' }}
                                            onClick={() => handleEliminar(r)}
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

            <form className="card stack" onSubmit={handleCrear}>
                <h3 className="card-title mb-0">Agregar gasto recurrente</h3>
                <div className="form-grid">
                    <div className="field">
                        <label>Concepto</label>
                        <input
                            className="input"
                            placeholder="Ej: Alquiler, Expensas, Luz, Internet"
                            value={form.concepto}
                            onChange={(e) => setForm((p) => ({ ...p, concepto: e.target.value }))}
                        />
                    </div>
                    <div className="field">
                        <label>Monto base</label>
                        <input
                            className="input"
                            inputMode="decimal"
                            placeholder="Ej: 450000"
                            value={form.monto}
                            onChange={(e) => setForm((p) => ({ ...p, monto: e.target.value }))}
                        />
                    </div>
                    <div className="field">
                        <label>Moneda</label>
                        <select
                            className="select"
                            value={form.moneda}
                            onChange={(e) => setForm((p) => ({ ...p, moneda: e.target.value }))}
                        >
                            <option value="ARS">ARS</option>
                            <option value="USD">USD</option>
                        </select>
                    </div>
                    <div className="field">
                        <label>Día de vencimiento (opcional)</label>
                        <input
                            type="number"
                            min={1}
                            max={31}
                            className="input"
                            placeholder="1 - 31"
                            value={form.dia_vencimiento}
                            onChange={(e) => setForm((p) => ({ ...p, dia_vencimiento: e.target.value }))}
                        />
                    </div>
                </div>
                <div className="form-actions mt-0">
                    <button type="submit" className="btn btn-primary btn-sm" disabled={creando}>
                        {creando ? 'Guardando...' : '+ Agregar recurrente'}
                    </button>
                </div>
            </form>
        </div>
    )
}
