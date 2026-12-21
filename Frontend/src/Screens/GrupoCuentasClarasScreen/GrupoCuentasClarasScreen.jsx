import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import PersonaPill from '../../components/PersonaPill/PersonaPill'
import SelectorColor from '../../components/SelectorColor/SelectorColor'
import { useAuth } from '../../Context/AuthContext'
import {
    actualizarGasto,
    actualizarGrupo,
    actualizarPersona,
    agregarPersona,
    crearGasto,
    eliminarGasto,
    eliminarPersona,
    obtenerBalances,
    obtenerEstadisticas,
    obtenerGastos,
    obtenerGrupo
} from '../../services/cuentasClarasService'
import {
    COLORES_GRAFICO,
    fechaHoyInput,
    formatearFecha,
    formatearFechaInput,
    formatearMes,
    formatearMoneda
} from '../../utils/formato'
import { colorSeguro, estiloAvatar, estiloPill } from '../../utils/colores'
import './GrupoCuentasClarasScreen.css'

const CATEGORIAS_SUGERIDAS = [
    'Supermercado',
    'Comida y bebida',
    'Transporte',
    'Alojamiento',
    'Entretenimiento',
    'Servicios',
    'Salud',
    'Ropa',
    'Regalos',
    'Otros'
]

const PERSONA_INICIAL = {
    nombre: '',
    email: ''
}

const FILTROS_ESTADISTICAS_INICIALES = {
    categoria: '',
    pagador_id: '',
    persona_id: '',
    desde: '',
    hasta: ''
}

function inicial(nombre) {
    return (nombre || '?').trim().charAt(0).toUpperCase() || '?'
}

function idDe(valor) {
    return String(valor?._id ?? valor ?? '')
}

function usuarioDePersona(persona) {
    return persona?.fk_id_usuario?._id ?? persona?.fk_id_usuario ?? null
}

/* Reparte un monto en centavos entre los ids indicados (el residuo va al primero) */
function calcularRepartoIgual(ids, montoTexto) {
    const monto = Number(montoTexto)
    const resultado = {}

    if (!Number.isFinite(monto) || monto <= 0 || ids.length === 0) {
        ids.forEach((id) => {
            resultado[id] = ''
        })
        return resultado
    }

    const totalCentavos = Math.round(monto * 100)
    const base = Math.floor(totalCentavos / ids.length)
    const residuo = totalCentavos - base * ids.length

    ids.forEach((id, indice) => {
        resultado[id] = ((base + (indice === 0 ? residuo : 0)) / 100).toFixed(2)
    })

    return resultado
}

/* Gradiente para el grafico de dona (conic-gradient) a partir de items con total */
function gradienteDonut(items) {
    const total = items.reduce((acumulado, item) => acumulado + item.total, 0)

    if (total <= 0) return '#e2e8f0'

    let acumulado = 0

    const partes = items.map((item, indice) => {
        const inicio = (acumulado / total) * 100
        acumulado += item.total
        const fin = (acumulado / total) * 100
        return `${COLORES_GRAFICO[indice % COLORES_GRAFICO.length]} ${inicio.toFixed(2)}% ${fin.toFixed(2)}%`
    })

    return `conic-gradient(${partes.join(', ')})`
}

function formatearBalance(valor, moneda) {
    const numero = Number(valor) || 0
    return `${numero > 0 ? '+' : ''}${formatearMoneda(numero, moneda)}`
}

export default function GrupoCuentasClarasScreen() {
    const { grupoId } = useParams()
    const { user } = useAuth()

    const [grupo, setGrupo] = useState(null)
    const [personas, setPersonas] = useState([])
    const [resumen, setResumen] = useState({ cantidad_personas: 0, cantidad_gastos: 0, total_gastado: 0 })
    const [gastos, setGastos] = useState([])
    const [balancesData, setBalancesData] = useState(null)

    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [tab, setTab] = useState('personas')

    /* ---------- Edicion del grupo (creador) ---------- */
    const [editandoGrupo, setEditandoGrupo] = useState(false)
    const [formGrupo, setFormGrupo] = useState({ nombre: '', descripcion: '', moneda: 'ARS' })
    const [errorGrupo, setErrorGrupo] = useState('')
    const [guardandoGrupo, setGuardandoGrupo] = useState(false)

    /* ---------- Personas ---------- */
    const [formPersona, setFormPersona] = useState(PERSONA_INICIAL)
    const [errorPersona, setErrorPersona] = useState('')
    const [agregandoPersona, setAgregandoPersona] = useState(false)

    /* ---------- Gastos ---------- */
    const [mostrarFormGasto, setMostrarFormGasto] = useState(false)
    const [gastoEditandoId, setGastoEditandoId] = useState(null)
    const [formGasto, setFormGasto] = useState({
        descripcion: '',
        monto: '',
        categoria: '',
        fecha: fechaHoyInput(),
        pagador_id: '',
        tipo_division: 'equitativa'
    })
    const [participantesSeleccionados, setParticipantesSeleccionados] = useState([])
    const [montosPersonalizados, setMontosPersonalizados] = useState({})
    const [errorGasto, setErrorGasto] = useState('')
    const [guardandoGasto, setGuardandoGasto] = useState(false)
    const formGastoRef = useRef(null)

    const [filtroGastoTexto, setFiltroGastoTexto] = useState('')
    const [filtroGastoCategoria, setFiltroGastoCategoria] = useState('')
    const [filtroGastoPersona, setFiltroGastoPersona] = useState('')

    /* ---------- Estadisticas ---------- */
    const [filtrosEstadisticas, setFiltrosEstadisticas] = useState(FILTROS_ESTADISTICAS_INICIALES)
    const [estadisticas, setEstadisticas] = useState(null)
    const [cargandoEstadisticas, setCargandoEstadisticas] = useState(true)
    const [errorEstadisticas, setErrorEstadisticas] = useState('')
    const [recargaEstadisticas, setRecargaEstadisticas] = useState(0)

    const hayGrupo = Boolean(grupo)

    const cargarDatosBase = useCallback(async () => {
        const [grupoData, gastosData, balancesDataRespuesta] = await Promise.all([
            obtenerGrupo(grupoId),
            obtenerGastos(grupoId),
            obtenerBalances(grupoId)
        ])

        if (!grupoData.ok) {
            setError(grupoData.message)
            setCargando(false)
            return false
        }

        setGrupo(grupoData.data.grupo)
        setPersonas(grupoData.data.personas)
        setResumen(grupoData.data.resumen)

        if (gastosData.ok) {
            setGastos(gastosData.data.gastos)
        }

        if (balancesDataRespuesta.ok) {
            setBalancesData(balancesDataRespuesta.data)
        }

        setError('')
        setCargando(false)
        return true
    }, [grupoId])

    /* Carga inicial del grupo, sus gastos y balances */
    useEffect(() => {
        let activo = true

        Promise.all([
            obtenerGrupo(grupoId),
            obtenerGastos(grupoId),
            obtenerBalances(grupoId)
        ]).then(([grupoData, gastosData, balancesDataRespuesta]) => {
            if (!activo) return

            if (!grupoData.ok) {
                setError(grupoData.message)
                setCargando(false)
                return
            }

            setGrupo(grupoData.data.grupo)
            setPersonas(grupoData.data.personas)
            setResumen(grupoData.data.resumen)

            if (gastosData.ok) {
                setGastos(gastosData.data.gastos)
            }

            if (balancesDataRespuesta.ok) {
                setBalancesData(balancesDataRespuesta.data)
            }

            setError('')
            setCargando(false)
        })

        return () => {
            activo = false
        }
    }, [grupoId])

    /* Estadisticas: se recalculan al cambiar los filtros o cuando se pide una recarga */
    useEffect(() => {
        if (cargando || !hayGrupo) return undefined

        let activo = true

        obtenerEstadisticas(grupoId, filtrosEstadisticas).then((data) => {
            if (!activo) return

            if (data.ok) {
                setEstadisticas(data.data)
                setErrorEstadisticas('')
            } else {
                setErrorEstadisticas(data.message)
            }

            setCargandoEstadisticas(false)
        })

        return () => {
            activo = false
        }
    }, [cargando, hayGrupo, grupoId, filtrosEstadisticas, recargaEstadisticas])

    useEffect(() => {
        if (mostrarFormGasto && formGastoRef.current) {
            formGastoRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
    }, [mostrarFormGasto, gastoEditandoId])

    const refrescarTodo = useCallback(async () => {
        await cargarDatosBase()
        setCargandoEstadisticas(true)
        setRecargaEstadisticas((anterior) => anterior + 1)
    }, [cargarDatosBase])

    function limpiarAvisos() {
        setError('')
        setMensaje('')
    }

    /* ---------- Datos derivados (no hooks) ---------- */

    const categoriasDisponibles = useMemo(
        () => [...new Set(gastos.map((gasto) => gasto.categoria).filter(Boolean))].sort(),
        [gastos]
    )

    const categoriasSugeridas = useMemo(
        () => [...new Set([...CATEGORIAS_SUGERIDAS, ...categoriasDisponibles])],
        [categoriasDisponibles]
    )

    if (cargando) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <div className="empty">Cargando grupo...</div>
                </main>
            </div>
        )
    }

    if (!grupo) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <Link to="/cuentas-claras" className="back-link">← Volver a Cuentas Claras</Link>
                    <div className="alert alert-error">{error || 'No se pudo cargar el grupo'}</div>
                </main>
            </div>
        )
    }

    const moneda = grupo.moneda || 'ARS'
    const esCreador = grupo.rol === 'creador'
    const idCreador = idDe(grupo.fk_id_creador)

    const miBalance = (balancesData?.balances || []).find(
        (balance) => String(balance.persona._id) === String(grupo.persona_id)
    )

    /* ---------- Helpers ---------- */

    function nombrePersona(valor) {
        if (valor && typeof valor === 'object' && valor.nombre) return valor.nombre
        const buscada = personas.find((persona) => String(persona._id) === idDe(valor))
        return buscada ? buscada.nombre : 'Persona eliminada'
    }

    function personaPorId(valor) {
        const id = idDe(valor)
        return personas.find((persona) => String(persona._id) === id) || null
    }

    function colorPersona(valor, indice = 0) {
        const persona = valor && typeof valor === 'object' && valor.color !== undefined
            ? valor
            : personaPorId(valor)
        return colorSeguro(persona?.color, indice)
    }

    function puedeGestionarGasto(gasto) {
        if (esCreador) return true
        return String(gasto.fk_id_creador) === String(user?.id)
    }

    function esPersonaDelCreador(persona) {
        const usuarioId = usuarioDePersona(persona)
        return Boolean(usuarioId && String(usuarioId) === idCreador)
    }

    /* ============================================================
       Grupo
       ============================================================ */

    function iniciarEdicionGrupo() {
        limpiarAvisos()
        setFormGrupo({
            nombre: grupo.nombre,
            descripcion: grupo.descripcion || '',
            moneda: grupo.moneda || 'ARS'
        })
        setErrorGrupo('')
        setEditandoGrupo(true)
    }

    async function handleGuardarGrupo(event) {
        event.preventDefault()
        setErrorGrupo('')

        if (!formGrupo.nombre.trim()) {
            setErrorGrupo('El nombre del grupo no puede estar vacío')
            return
        }

        setGuardandoGrupo(true)
        const data = await actualizarGrupo(grupoId, {
            nombre: formGrupo.nombre,
            descripcion: formGrupo.descripcion,
            moneda: formGrupo.moneda
        })
        setGuardandoGrupo(false)

        if (!data.ok) {
            setErrorGrupo(data.message)
            return
        }

        setGrupo((anterior) => ({ ...anterior, ...data.data.grupo }))
        setEditandoGrupo(false)
        setMensaje('Datos del grupo actualizados correctamente.')
        await refrescarTodo()
    }

    /* ============================================================
       Personas
       ============================================================ */

    async function handleAgregarPersona(event) {
        event.preventDefault()
        limpiarAvisos()
        setErrorPersona('')

        if (!formPersona.nombre.trim()) {
            setErrorPersona('Ingresá el nombre de la persona')
            return
        }

        const payload = { nombre: formPersona.nombre }

        if (formPersona.email.trim()) {
            payload.email = formPersona.email.trim()
        }

        setAgregandoPersona(true)
        const data = await agregarPersona(grupoId, payload)
        setAgregandoPersona(false)

        if (!data.ok) {
            setErrorPersona(data.message)
            return
        }

        const personaCreada = data.data.persona
        setFormPersona(PERSONA_INICIAL)
        setMensaje(
            usuarioDePersona(personaCreada)
                ? `"${personaCreada.nombre}" se agregó al grupo y quedó vinculada a su cuenta de usuario.`
                : `"${personaCreada.nombre}" se agregó al grupo como invitada (sin cuenta de usuario).`
        )
        await refrescarTodo()
    }

    async function handleEliminarPersona(persona) {
        limpiarAvisos()

        if (!window.confirm(`¿Quitar a "${persona.nombre}" del grupo?`)) {
            return
        }

        const data = await eliminarPersona(grupoId, persona._id)

        if (!data.ok) {
            setError(data.message)
            return
        }

        const personaId = String(persona._id)
        setParticipantesSeleccionados((anteriores) => anteriores.filter((id) => id !== personaId))
        setMontosPersonalizados((anteriores) => {
            const copia = { ...anteriores }
            delete copia[personaId]
            return copia
        })
        setFormGasto((anterior) => (
            String(anterior.pagador_id) === personaId
                ? { ...anterior, pagador_id: grupo.persona_id || '' }
                : anterior
        ))

        setMensaje(`"${persona.nombre}" fue quitada del grupo.`)
        await refrescarTodo()
    }

    async function handleCambiarColorPersona(persona, nuevoColor) {
        limpiarAvisos()
        const data = await actualizarPersona(grupoId, persona._id, { color: nuevoColor })

        if (!data.ok) {
            setError(data.message)
            return
        }

        const actualizada = data.data.persona

        setPersonas((actuales) => actuales.map((actual) =>
            String(actual._id) === String(actualizada._id)
                ? { ...actual, ...actualizada }
                : actual
        ))

        setBalancesData((anterior) => {
            if (!anterior) return anterior

            return {
                ...anterior,
                balances: (anterior.balances || []).map((balance) =>
                    String(balance.persona._id) === String(actualizada._id)
                        ? { ...balance, persona: { ...balance.persona, color: actualizada.color } }
                        : balance
                ),
                transferencias_sugeridas: (anterior.transferencias_sugeridas || []).map((transferencia) => ({
                    ...transferencia,
                    deudor: String(transferencia.deudor._id) === String(actualizada._id)
                        ? { ...transferencia.deudor, color: actualizada.color }
                        : transferencia.deudor,
                    acreedor: String(transferencia.acreedor._id) === String(actualizada._id)
                        ? { ...transferencia.acreedor, color: actualizada.color }
                        : transferencia.acreedor
                }))
            }
        })

        setMensaje(`Color de ${actualizada.nombre} actualizado.`)
    }

    /* ============================================================
       Gastos
       ============================================================ */

    function iniciarNuevoGasto() {
        limpiarAvisos()
        setGastoEditandoId(null)
        setFormGasto({
            descripcion: '',
            monto: '',
            categoria: '',
            fecha: fechaHoyInput(),
            pagador_id: grupo.persona_id || personas[0]?._id || '',
            tipo_division: 'equitativa'
        })
        setParticipantesSeleccionados(personas.map((persona) => String(persona._id)))
        setMontosPersonalizados({})
        setErrorGasto('')
        setMostrarFormGasto(true)
    }

    function cancelarFormGasto() {
        setMostrarFormGasto(false)
        setGastoEditandoId(null)
        setErrorGasto('')
    }

    function iniciarEdicionGasto(gasto) {
        limpiarAvisos()
        const idPagador = idDe(gasto.fk_id_pagador)
        const idsParticipantes = gasto.participantes.map((participante) => idDe(participante.fk_id_persona))
        const montos = {}

        gasto.participantes.forEach((participante) => {
            montos[idDe(participante.fk_id_persona)] = String(participante.monto)
        })

        setGastoEditandoId(gasto._id)
        setFormGasto({
            descripcion: gasto.descripcion,
            monto: String(gasto.monto),
            categoria: gasto.categoria || '',
            fecha: formatearFechaInput(gasto.fecha),
            pagador_id: idPagador,
            tipo_division: gasto.tipo_division || 'equitativa'
        })
        setParticipantesSeleccionados(idsParticipantes)
        setMontosPersonalizados(montos)
        setErrorGasto('')
        setMostrarFormGasto(true)
    }

    function handleChangeGasto(event) {
        const { name, value } = event.target
        setFormGasto((anterior) => ({ ...anterior, [name]: value }))
    }

    function cambiarTipoDivision(event) {
        const nuevoTipo = event.target.value
        setFormGasto((anterior) => ({ ...anterior, tipo_division: nuevoTipo }))

        if (nuevoTipo === 'personalizada') {
            setMontosPersonalizados(calcularRepartoIgual(participantesSeleccionados, formGasto.monto))
        }
    }

    function toggleParticipante(personaId) {
        setParticipantesSeleccionados((anteriores) => (
            anteriores.includes(personaId)
                ? anteriores.filter((id) => id !== personaId)
                : [...anteriores, personaId]
        ))
    }

    function seleccionarTodosParticipantes() {
        setParticipantesSeleccionados(personas.map((persona) => String(persona._id)))
    }

    function limpiarParticipantes() {
        setParticipantesSeleccionados([])
    }

    function repartirEnPartesIguales() {
        setMontosPersonalizados(calcularRepartoIgual(participantesSeleccionados, formGasto.monto))
    }

    async function handleGuardarGasto(event) {
        event.preventDefault()
        limpiarAvisos()
        setErrorGasto('')

        if (!formGasto.descripcion.trim()) {
            setErrorGasto('Ingresá una descripción para el gasto')
            return
        }

        const monto = Number(formGasto.monto)

        if (!Number.isFinite(monto) || monto <= 0) {
            setErrorGasto('El monto debe ser un número mayor a 0')
            return
        }

        if (!formGasto.pagador_id) {
            setErrorGasto('Elegí quién pagó el gasto')
            return
        }

        if (participantesSeleccionados.length === 0) {
            setErrorGasto('Seleccioná al menos un participante')
            return
        }

        let participantes

        if (formGasto.tipo_division === 'personalizada') {
            participantes = []

            for (const personaId of participantesSeleccionados) {
                const valor = Number(montosPersonalizados[personaId])

                if (!Number.isFinite(valor) || valor <= 0) {
                    setErrorGasto('En la división personalizada cada participante seleccionado debe tener un monto mayor a 0')
                    return
                }

                participantes.push({ persona_id: personaId, monto: Math.round(valor * 100) / 100 })
            }

            const sumaCentavos = participantes.reduce(
                (acumulado, participante) => acumulado + Math.round(participante.monto * 100),
                0
            )
            const totalCentavos = Math.round(monto * 100)

            if (sumaCentavos !== totalCentavos) {
                setErrorGasto(
                    `La suma de los participantes (${formatearMoneda(sumaCentavos / 100, moneda)}) debe ser igual al monto del gasto (${formatearMoneda(totalCentavos / 100, moneda)})`
                )
                return
            }
        } else {
            participantes = participantesSeleccionados
        }

        const payload = {
            descripcion: formGasto.descripcion,
            monto,
            categoria: formGasto.categoria,
            fecha: formGasto.fecha || fechaHoyInput(),
            pagador_id: formGasto.pagador_id,
            tipo_division: formGasto.tipo_division,
            participantes
        }

        const eraEdicion = Boolean(gastoEditandoId)

        setGuardandoGasto(true)
        const data = eraEdicion
            ? await actualizarGasto(grupoId, gastoEditandoId, payload)
            : await crearGasto(grupoId, payload)
        setGuardandoGasto(false)

        if (!data.ok) {
            setErrorGasto(data.message)
            return
        }

        setMostrarFormGasto(false)
        setGastoEditandoId(null)
        setMensaje(eraEdicion ? 'Gasto actualizado correctamente.' : 'Gasto registrado correctamente.')
        await refrescarTodo()
    }

    async function handleEliminarGasto(gasto) {
        limpiarAvisos()

        if (!window.confirm(`¿Eliminar el gasto "${gasto.descripcion}"?`)) {
            return
        }

        const data = await eliminarGasto(grupoId, gasto._id)

        if (!data.ok) {
            setError(data.message)
            return
        }

        if (gastoEditandoId === gasto._id) {
            setMostrarFormGasto(false)
            setGastoEditandoId(null)
        }

        setMensaje('Gasto eliminado correctamente.')
        await refrescarTodo()
    }

    /* ---------- Filtros de la lista de gastos (en el cliente) ---------- */

    function gastoIncluyePersona(gasto, personaId) {
        if (!personaId) return true
        if (idDe(gasto.fk_id_pagador) === personaId) return true
        return gasto.participantes.some((participante) => idDe(participante.fk_id_persona) === personaId)
    }

    const gastosFiltrados = gastos.filter((gasto) => {
        const texto = filtroGastoTexto.trim().toLowerCase()
        const coincideTexto = !texto || (gasto.descripcion || '').toLowerCase().includes(texto)
        const coincideCategoria = !filtroGastoCategoria || gasto.categoria === filtroGastoCategoria
        const coincidePersona = gastoIncluyePersona(gasto, filtroGastoPersona)
        return coincideTexto && coincideCategoria && coincidePersona
    })

    const totalFiltrado = gastosFiltrados.reduce(
        (acumulado, gasto) => acumulado + Math.round(gasto.monto * 100),
        0
    ) / 100

    const hayFiltrosGastos = Boolean(filtroGastoTexto.trim() || filtroGastoCategoria || filtroGastoPersona)

    /* ---------- Valores calculados del formulario de gasto ---------- */

    const montoFormulario = Number(formGasto.monto)
    const montoFormularioValido = Number.isFinite(montoFormulario) && montoFormulario > 0
    const totalFormularioCentavos = Math.round((montoFormularioValido ? montoFormulario : 0) * 100)

    const sumaPersonalizadaCentavos = participantesSeleccionados.reduce((acumulado, personaId) => {
        const valor = Number(montosPersonalizados[personaId])
        return acumulado + (Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) : 0)
    }, 0)

    const diferenciaPersonalizadaCentavos = totalFormularioCentavos - sumaPersonalizadaCentavos

    /* ---------- Estadisticas: filtros ---------- */

    function cambiarFiltroEstadisticas(campo, valor) {
        setCargandoEstadisticas(true)
        setFiltrosEstadisticas((anterior) => ({ ...anterior, [campo]: valor }))
    }

    function limpiarFiltrosEstadisticas() {
        setCargandoEstadisticas(true)
        setFiltrosEstadisticas(FILTROS_ESTADISTICAS_INICIALES)
    }

    const hayFiltrosEstadisticas = Object.values(filtrosEstadisticas).some(Boolean)

    /* ============================================================
       Render
       ============================================================ */

    function renderBarras(items, obtenerEtiqueta, obtenerValor, obtenerClave, obtenerColor) {
        const maximo = Math.max(...items.map(obtenerValor), 0)

        return (
            <div className="chart-list">
                {items.map((item, indice) => {
                    const valor = obtenerValor(item)
                    const ancho = maximo > 0 ? Math.max((valor / maximo) * 100, valor > 0 ? 2 : 0) : 0
                    const etiqueta = obtenerEtiqueta(item)
                    const color = obtenerColor
                        ? obtenerColor(item, indice)
                        : COLORES_GRAFICO[indice % COLORES_GRAFICO.length]

                    return (
                        <div className="chart-row" key={obtenerClave(item, indice)}>
                            <span className="chart-label" title={etiqueta}>{etiqueta}</span>
                            <div className="chart-track">
                                <div
                                    className="chart-fill"
                                    style={{
                                        width: `${ancho}%`,
                                        background: color
                                    }}
                                ></div>
                            </div>
                            <span className="chart-value">{formatearMoneda(valor, moneda)}</span>
                        </div>
                    )
                })}
            </div>
        )
    }

    function renderPersonasTab() {
        return (
            <div className="stack" style={{ gap: 16 }}>
                {esCreador ? (
                    <form className="card" onSubmit={handleAgregarPersona}>
                        <h2 className="card-title">Agregar persona al grupo</h2>
                        <p className="muted small" style={{ marginTop: 0 }}>
                            Podés agregar a cualquier persona, use o no la app. Si el email pertenece a un usuario
                            registrado, la persona queda vinculada a su cuenta automáticamente: ese usuario va a poder
                            entrar al grupo, ver los gastos y cargar los suyos. Si no, queda como invitada.
                            Cada persona recibe un color distintivo para reconocerla en gastos, balances y gráficos;
                            después podés cambiarlo con el botón de color.
                        </p>

                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="persona-nombre">Nombre</label>
                                <input
                                    className="input"
                                    id="persona-nombre"
                                    placeholder="Ej: Juan Pérez"
                                    value={formPersona.nombre}
                                    onChange={(event) => setFormPersona({ ...formPersona, nombre: event.target.value })}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="persona-email">Email (opcional)</label>
                                <input
                                    className="input"
                                    id="persona-email"
                                    type="email"
                                    placeholder="Ej: juan@mail.com"
                                    value={formPersona.email}
                                    onChange={(event) => setFormPersona({ ...formPersona, email: event.target.value })}
                                />
                            </div>
                        </div>

                        {errorPersona && <div className="alert alert-error mt-8">{errorPersona}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={agregandoPersona}>
                                {agregandoPersona ? 'Agregando...' : '+ Agregar persona'}
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="alert alert-info">
                        Solo el creador del grupo puede agregar o quitar personas. Vos podés ver el grupo, cargar gastos
                        y editar o eliminar los gastos que vos registraste.
                    </div>
                )}

                <div className="card">
                    <div className="row row-between mb-12">
                        <h2 className="card-title" style={{ margin: 0 }}>Personas del grupo</h2>
                        <span className="small muted">{personas.length} persona(s)</span>
                    </div>

                    {personas.length === 0 ? (
                        <div className="empty">Este grupo todavía no tiene personas.</div>
                    ) : (
                        <div className="stack-sm">
                            {personas.map((persona, indice) => {
                                const vinculada = Boolean(usuarioDePersona(persona))
                                const delCreador = esPersonaDelCreador(persona)
                                const esMiPersona = String(persona._id) === String(grupo.persona_id)
                                const puedoQuitarla = esCreador && !delCreador
                                const color = colorPersona(persona, indice)

                                return (
                                    <div key={persona._id} className="persona-row">
                                        <div className="row" style={{ gap: 10, minWidth: 0 }}>
                                            <div className="avatar" style={estiloAvatar(color)}>
                                                {inicial(persona.nombre)}
                                            </div>
                                            <div style={{ minWidth: 0 }}>
                                                <div className="row" style={{ gap: 6 }}>
                                                    <PersonaPill nombre={persona.nombre} color={color} />
                                                    {delCreador && <span className="badge badge-primary">Creador</span>}
                                                    {esMiPersona && <span className="badge badge-info">Vos</span>}
                                                    {vinculada ? (
                                                        <span className="badge badge-success">Cuenta vinculada</span>
                                                    ) : (
                                                        <span className="badge badge-neutral">Invitado</span>
                                                    )}
                                                </div>
                                                {persona.email && <div className="small muted">{persona.email}</div>}
                                            </div>
                                        </div>

                                        {esCreador && (
                                            <div className="row" style={{ gap: 6 }}>
                                                <SelectorColor
                                                    color={color}
                                                    onChange={(nuevoColor) => handleCambiarColorPersona(persona, nuevoColor)}
                                                    titulo={`Elegir color de ${persona.nombre}`}
                                                />
                                                {puedoQuitarla && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-danger btn-sm"
                                                        onClick={() => handleEliminarPersona(persona)}
                                                    >
                                                        Quitar
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    )}

                    {esCreador && (
                        <p className="small muted" style={{ marginBottom: 0, marginTop: 12 }}>
                            Usá el botón de color junto a cada persona para elegir otro de la paleta. Para quitar a una
                            persona que ya tiene gastos asociados, primero eliminá o reasigná esos gastos.
                        </p>
                    )}
                </div>
            </div>
        )
    }

    function renderGastosTab() {
        return (
            <div className="stack" style={{ gap: 16 }}>
                {mostrarFormGasto && (
                    <form
                        className="card"
                        ref={formGastoRef}
                        style={{ scrollMarginTop: 72 }}
                        onSubmit={handleGuardarGasto}
                    >
                        <div className="row row-between mb-12">
                            <h2 className="card-title" style={{ margin: 0 }}>
                                {gastoEditandoId ? 'Editar gasto' : 'Nuevo gasto'}
                            </h2>
                            {gastoEditandoId && <span className="badge badge-warning">Editando</span>}
                        </div>

                        <div className="form-grid">
                            <div className="field field-full">
                                <label htmlFor="gasto-descripcion">Descripción</label>
                                <input
                                    className="input"
                                    id="gasto-descripcion"
                                    name="descripcion"
                                    placeholder="Ej: Cena en el restó"
                                    value={formGasto.descripcion}
                                    onChange={handleChangeGasto}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="gasto-monto">Monto ({moneda})</label>
                                <input
                                    className="input"
                                    id="gasto-monto"
                                    name="monto"
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    value={formGasto.monto}
                                    onChange={handleChangeGasto}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="gasto-categoria">Categoría</label>
                                <input
                                    className="input"
                                    id="gasto-categoria"
                                    name="categoria"
                                    list="categorias-gasto-sugeridas"
                                    placeholder="Ej: Supermercado (vacío = Otros)"
                                    value={formGasto.categoria}
                                    onChange={handleChangeGasto}
                                />
                                <datalist id="categorias-gasto-sugeridas">
                                    {categoriasSugeridas.map((categoria) => (
                                        <option key={categoria} value={categoria} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="field">
                                <label htmlFor="gasto-fecha">Fecha</label>
                                <input
                                    className="input"
                                    id="gasto-fecha"
                                    name="fecha"
                                    type="date"
                                    value={formGasto.fecha}
                                    onChange={handleChangeGasto}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="gasto-pagador">¿Quién pagó?</label>
                                <select
                                    className="select"
                                    id="gasto-pagador"
                                    name="pagador_id"
                                    value={formGasto.pagador_id}
                                    onChange={handleChangeGasto}
                                >
                                    <option value="">Elegí una persona...</option>
                                    {personas.map((persona) => (
                                        <option key={persona._id} value={persona._id}>
                                            {persona.nombre}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="field">
                                <label htmlFor="gasto-division">¿Cómo se divide?</label>
                                <select
                                    className="select"
                                    id="gasto-division"
                                    name="tipo_division"
                                    value={formGasto.tipo_division}
                                    onChange={cambiarTipoDivision}
                                >
                                    <option value="equitativa">Equitativa (en partes iguales)</option>
                                    <option value="personalizada">Personalizada (monto por persona)</option>
                                </select>
                            </div>
                        </div>

                        <div className="mt-16">
                            <div className="row row-between" style={{ marginBottom: 8 }}>
                                <div>
                                    <h3 className="section-title" style={{ margin: 0 }}>
                                        Participantes ({participantesSeleccionados.length} de {personas.length})
                                    </h3>
                                    <span className="small muted">¿Entre quiénes se divide este gasto?</span>
                                </div>
                                <div className="row">
                                    <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={seleccionarTodosParticipantes}
                                    >
                                        Todos
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={limpiarParticipantes}
                                    >
                                        Ninguno
                                    </button>
                                </div>
                            </div>

                            <div className="checkbox-row">
                                {personas.map((persona) => {
                                    const personaId = String(persona._id)
                                    const seleccionada = participantesSeleccionados.includes(personaId)

                                    return (
                                        <label
                                            key={personaId}
                                            className="checkbox-pill checkbox-pill-persona"
                                            style={estiloPill(persona.color)}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={seleccionada}
                                                onChange={() => toggleParticipante(personaId)}
                                            />
                                            {persona.nombre}
                                        </label>
                                    )
                                })}
                            </div>

                            {formGasto.tipo_division === 'equitativa' && (
                                <p className="small muted mt-8" style={{ marginBottom: 0 }}>
                                    {participantesSeleccionados.length > 0 && montoFormularioValido
                                        ? `A cada participante le corresponden aproximadamente ${formatearMoneda(
                                            montoFormulario / participantesSeleccionados.length,
                                            moneda
                                        )}. Si sobran centavos, se le suman al primero de la lista.`
                                        : 'El monto se reparte en partes iguales entre los participantes seleccionados.'}
                                </p>
                            )}

                            {formGasto.tipo_division === 'personalizada' && (
                                <div className="mt-16">
                                    <div className="row row-between" style={{ marginBottom: 8 }}>
                                        <h3 className="section-title" style={{ margin: 0 }}>
                                            Montos por participante
                                        </h3>
                                        <button
                                            type="button"
                                            className="btn btn-secondary btn-sm"
                                            onClick={repartirEnPartesIguales}
                                            disabled={participantesSeleccionados.length === 0 || !montoFormularioValido}
                                        >
                                            Repartir en partes iguales
                                        </button>
                                    </div>

                                    {participantesSeleccionados.length === 0 ? (
                                        <p className="small muted" style={{ margin: 0 }}>
                                            Seleccioná al menos un participante arriba para asignarle un monto.
                                        </p>
                                    ) : (
                                        <div className="stack-sm">
                                            {personas
                                                .filter((persona) => participantesSeleccionados.includes(String(persona._id)))
                                                .map((persona) => {
                                                    const personaId = String(persona._id)

                                                    return (
                                                        <div key={personaId} className="row row-between" style={{ gap: 12 }}>
                                                            <label
                                                                htmlFor={`monto-persona-${personaId}`}
                                                                className="row"
                                                                style={{ gap: 6, cursor: 'pointer' }}
                                                            >
                                                                <PersonaPill
                                                                    nombre={persona.nombre}
                                                                    color={persona.color}
                                                                    className="pequena"
                                                                />
                                                            </label>
                                                            <input
                                                                id={`monto-persona-${personaId}`}
                                                                className="input input-sm"
                                                                style={{ maxWidth: 160 }}
                                                                type="number"
                                                                min="0.01"
                                                                step="0.01"
                                                                inputMode="decimal"
                                                                placeholder="0.00"
                                                                value={montosPersonalizados[personaId] ?? ''}
                                                                onChange={(event) => setMontosPersonalizados((anteriores) => ({
                                                                    ...anteriores,
                                                                    [personaId]: event.target.value
                                                                }))}
                                                            />
                                                        </div>
                                                    )
                                                })}

                                            {montoFormularioValido && (
                                                <div
                                                    className={`alert ${
                                                        diferenciaPersonalizadaCentavos === 0
                                                            ? 'alert-success'
                                                            : 'alert-warning'
                                                    }`}
                                                >
                                                    {diferenciaPersonalizadaCentavos === 0 &&
                                                        'La suma de los participantes coincide con el monto del gasto.'}
                                                    {diferenciaPersonalizadaCentavos > 0 &&
                                                        `Falta asignar ${formatearMoneda(
                                                            diferenciaPersonalizadaCentavos / 100,
                                                            moneda
                                                        )} para llegar al monto del gasto.`}
                                                    {diferenciaPersonalizadaCentavos < 0 &&
                                                        `Te pasaste por ${formatearMoneda(
                                                            Math.abs(diferenciaPersonalizadaCentavos) / 100,
                                                            moneda
                                                        )} respecto del monto del gasto.`}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {errorGasto && <div className="alert alert-error mt-8">{errorGasto}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={guardandoGasto}>
                                {guardandoGasto
                                    ? 'Guardando...'
                                    : gastoEditandoId
                                        ? 'Guardar cambios'
                                        : 'Registrar gasto'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={cancelarFormGasto}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                {!mostrarFormGasto && (
                    <div className="row row-between">
                        <p className="muted small" style={{ margin: 0 }}>
                            Anotá cada gasto indicando quién lo pagó y entre quiénes se divide. Cualquier integrante del
                            grupo puede cargar gastos.
                        </p>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={iniciarNuevoGasto}
                            disabled={personas.length === 0}
                        >
                            + Nuevo gasto
                        </button>
                    </div>
                )}

                <div className="card">
                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="filtro-gasto-texto">Buscar</label>
                            <input
                                className="input input-sm"
                                id="filtro-gasto-texto"
                                placeholder="Por descripción..."
                                value={filtroGastoTexto}
                                onChange={(event) => setFiltroGastoTexto(event.target.value)}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="filtro-gasto-categoria">Categoría</label>
                            <select
                                className="select input-sm"
                                id="filtro-gasto-categoria"
                                value={filtroGastoCategoria}
                                onChange={(event) => setFiltroGastoCategoria(event.target.value)}
                            >
                                <option value="">Todas</option>
                                {categoriasDisponibles.map((categoria) => (
                                    <option key={categoria} value={categoria}>{categoria}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="filtro-gasto-persona">Persona (pagó o participó)</label>
                            <select
                                className="select input-sm"
                                id="filtro-gasto-persona"
                                value={filtroGastoPersona}
                                onChange={(event) => setFiltroGastoPersona(event.target.value)}
                            >
                                <option value="">Todas</option>
                                {personas.map((persona) => (
                                    <option key={persona._id} value={persona._id}>{persona.nombre}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="row row-between mt-8">
                        <span className="small muted">
                            {gastosFiltrados.length} gasto(s)
                            {hayFiltrosGastos ? ` de ${gastos.length}` : ''}
                            {' · '}Total: <span className="strong">{formatearMoneda(totalFiltrado, moneda)}</span>
                        </span>
                        {hayFiltrosGastos && (
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                    setFiltroGastoTexto('')
                                    setFiltroGastoCategoria('')
                                    setFiltroGastoPersona('')
                                }}
                            >
                                Limpiar filtros
                            </button>
                        )}
                    </div>
                </div>

                {gastos.length === 0 && (
                    <div className="empty">
                        <strong>Todavía no hay gastos en este grupo</strong>
                        {esCreador || personas.length > 0
                            ? 'Cargá el primer gasto con el botón «Nuevo gasto» y la app va a calcular los balances automáticamente.'
                            : 'Cuando se cargue el primer gasto lo vas a ver acá.'}
                    </div>
                )}

                {gastos.length > 0 && gastosFiltrados.length === 0 && (
                    <div className="empty">
                        <strong>No hay gastos que coincidan con los filtros</strong>
                        Probá cambiando la búsqueda o limpiando los filtros.
                    </div>
                )}

                {gastosFiltrados.length > 0 && (
                    <div className="stack-sm">
                        {gastosFiltrados.map((gasto) => {
                            const gestionable = puedeGestionarGasto(gasto)
                            const editando = gastoEditandoId === gasto._id
                            const personaPagadora = personaPorId(gasto.fk_id_pagador)

                            return (
                                <article key={gasto._id} className={`gasto-card${editando ? ' editing' : ''}`}>
                                    <div className="gasto-info">
                                        <p className="gasto-descripcion">{gasto.descripcion}</p>

                                        <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                                            <span className="badge badge-info">{gasto.categoria || 'Otros'}</span>
                                            <span className="badge badge-neutral">{formatearFecha(gasto.fecha)}</span>
                                            <span className="badge badge-neutral">
                                                {gasto.tipo_division === 'equitativa'
                                                    ? 'División equitativa'
                                                    : 'División personalizada'}
                                            </span>
                                        </div>

                                        <div className="row" style={{ gap: 6, marginBottom: 4 }}>
                                            <span className="small muted">Pagó:</span>
                                            <PersonaPill
                                                nombre={nombrePersona(gasto.fk_id_pagador)}
                                                color={personaPagadora?.color}
                                                className="pequena"
                                            />
                                        </div>

                                        <div className="small muted">
                                            <span>Participan:</span>
                                            <div className="gasto-participantes">
                                                {gasto.participantes.map((participante, indice) => {
                                                    const persona = personaPorId(participante.fk_id_persona)

                                                    return (
                                                        <span
                                                            key={`${idDe(participante.fk_id_persona)}-${indice}`}
                                                            className="gasto-participante"
                                                        >
                                                            <PersonaPill
                                                                nombre={nombrePersona(participante.fk_id_persona)}
                                                                color={persona?.color}
                                                                indice={indice}
                                                                className="pequena"
                                                            />
                                                            <span className="tiny">
                                                                {formatearMoneda(participante.monto, moneda)}
                                                            </span>
                                                        </span>
                                                    )
                                                })}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="text-right">
                                        <div className="gasto-monto" style={{ marginBottom: 8 }}>
                                            {formatearMoneda(gasto.monto, moneda)}
                                        </div>

                                        {gestionable && (
                                            <div className="row" style={{ justifyContent: 'flex-end' }}>
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary btn-sm"
                                                    onClick={() => iniciarEdicionGasto(gasto)}
                                                >
                                                    Editar
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-danger btn-sm"
                                                    onClick={() => handleEliminarGasto(gasto)}
                                                >
                                                    Eliminar
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </article>
                            )
                        })}
                    </div>
                )}
            </div>
        )
    }

    function renderBalancesTab() {
        const balances = balancesData?.balances || []
        const transferencias = balancesData?.transferencias_sugeridas || []
        const totalGastado = balancesData?.total_gastado ?? resumen.total_gastado

        return (
            <div className="stack" style={{ gap: 16 }}>
                <div className="stats-row">
                    <div className="stat primary">
                        <div className="stat-label">Total gastado del grupo</div>
                        <div className="stat-value">{formatearMoneda(totalGastado, moneda)}</div>
                    </div>
                    <div className="stat">
                        <div className="stat-label">Gastos registrados</div>
                        <div className="stat-value">{gastos.length}</div>
                    </div>
                    <div className="stat">
                        <div className="stat-label">Transferencias para saldar</div>
                        <div className="stat-value">{transferencias.length}</div>
                    </div>
                </div>

                {gastos.length === 0 && (
                    <div className="alert alert-info">
                        Todavía no hay gastos cargados. Cuando registres el primero, acá vas a ver cuánto puso cada
                        persona, cuánto le corresponde y quién debe pagarle a quién.
                    </div>
                )}

                <div className="card">
                    <h2 className="card-title">Situación de cada persona</h2>
                    <p className="muted small" style={{ marginTop: 0 }}>
                        El saldo se calcula como lo que pagó cada persona menos lo que le corresponde de todos los
                        gastos. Si el saldo es positivo, le deben plata; si es negativo, debe plata.
                    </p>

                    {balances.length === 0 ? (
                        <div className="empty">No hay personas en el grupo.</div>
                    ) : (
                        <div className="grid grid-3">
                            {balances.map((balance) => {
                                const clase = balance.situacion === 'le_deben'
                                    ? 'acreedor'
                                    : balance.situacion === 'debe'
                                        ? 'deudor'
                                        : 'a-mano'
                                const badge = balance.situacion === 'le_deben'
                                    ? 'badge-success'
                                    : balance.situacion === 'debe'
                                        ? 'badge-danger'
                                        : 'badge-neutral'
                                const texto = balance.situacion === 'le_deben'
                                    ? 'Le deben'
                                    : balance.situacion === 'debe'
                                        ? 'Debe'
                                        : 'A mano'
                                const colorBalance = colorPersona(balance.persona)

                                return (
                                    <div key={balance.persona._id} className={`balance-card ${clase}`}>
                                        <div className="row" style={{ gap: 8 }}>
                                            <div className="avatar" style={estiloAvatar(colorBalance)}>
                                                {inicial(balance.persona.nombre)}
                                            </div>
                                            <div style={{ minWidth: 0 }}>
                                                <PersonaPill
                                                    nombre={balance.persona.nombre}
                                                    color={colorBalance}
                                                />
                                                <div style={{ marginTop: 4 }}>
                                                    <span className={`badge ${badge}`}>{texto}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="balance-monto">
                                            {formatearBalance(balance.balance, moneda)}
                                        </div>

                                        <div className="balance-line">
                                            <span className="muted">Pagó</span>
                                            <span>{formatearMoneda(balance.pagado, moneda)}</span>
                                        </div>
                                        <div className="balance-line">
                                            <span className="muted">Le corresponde</span>
                                            <span>{formatearMoneda(balance.le_corresponde, moneda)}</span>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                <div className="card">
                    <h2 className="card-title">¿Quién le paga a quién?</h2>
                    <p className="muted small" style={{ marginTop: 0 }}>
                        Sugerencias para saldar todas las deudas del grupo con la menor cantidad de transferencias
                        posible. Podés usar estos montos para hacer las transferencias reales.
                    </p>

                    {transferencias.length === 0 ? (
                        <div className="empty">
                            <strong>No hay deudas pendientes</strong>
                            {gastos.length === 0
                                ? 'Cuando cargues gastos vas a ver acá las transferencias sugeridas.'
                                : 'Todas las cuentas del grupo están saldadas.'}
                        </div>
                    ) : (
                        <div className="stack-sm">
                            {transferencias.map((transferencia, indice) => (
                                <div key={`${transferencia.deudor._id}-${transferencia.acreedor._id}-${indice}`} className="transfer-row">
                                    <PersonaPill
                                        nombre={transferencia.deudor.nombre}
                                        color={personaPorId(transferencia.deudor._id)?.color ?? transferencia.deudor.color}
                                    />
                                    <span className="muted small">le paga a</span>
                                    <PersonaPill
                                        nombre={transferencia.acreedor.nombre}
                                        color={personaPorId(transferencia.acreedor._id)?.color ?? transferencia.acreedor.color}
                                    />
                                    <span className="spacer"></span>
                                    <span className="strong">{formatearMoneda(transferencia.monto, moneda)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )
    }

    function renderEstadisticasTab() {
        return (
            <div className="stack" style={{ gap: 16 }}>
                <div className="card">
                    <div className="row row-between" style={{ marginBottom: 12 }}>
                        <h2 className="card-title" style={{ margin: 0 }}>Filtros de las estadísticas</h2>
                        {hayFiltrosEstadisticas && (
                            <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={limpiarFiltrosEstadisticas}
                            >
                                Limpiar filtros
                            </button>
                        )}
                    </div>

                    <div className="form-grid">
                        <div className="field">
                            <label htmlFor="est-categoria">Categoría</label>
                            <select
                                className="select input-sm"
                                id="est-categoria"
                                value={filtrosEstadisticas.categoria}
                                onChange={(event) => cambiarFiltroEstadisticas('categoria', event.target.value)}
                            >
                                <option value="">Todas</option>
                                {categoriasDisponibles.map((categoria) => (
                                    <option key={categoria} value={categoria}>{categoria}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="est-pagador">Pagador</label>
                            <select
                                className="select input-sm"
                                id="est-pagador"
                                value={filtrosEstadisticas.pagador_id}
                                onChange={(event) => cambiarFiltroEstadisticas('pagador_id', event.target.value)}
                            >
                                <option value="">Todos</option>
                                {personas.map((persona) => (
                                    <option key={persona._id} value={persona._id}>{persona.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="est-persona">Persona (pagó o participó)</label>
                            <select
                                className="select input-sm"
                                id="est-persona"
                                value={filtrosEstadisticas.persona_id}
                                onChange={(event) => cambiarFiltroEstadisticas('persona_id', event.target.value)}
                            >
                                <option value="">Todas</option>
                                {personas.map((persona) => (
                                    <option key={persona._id} value={persona._id}>{persona.nombre}</option>
                                ))}
                            </select>
                        </div>
                        <div className="field">
                            <label htmlFor="est-desde">Desde</label>
                            <input
                                className="input input-sm"
                                id="est-desde"
                                type="date"
                                value={filtrosEstadisticas.desde}
                                onChange={(event) => cambiarFiltroEstadisticas('desde', event.target.value)}
                            />
                        </div>
                        <div className="field">
                            <label htmlFor="est-hasta">Hasta</label>
                            <input
                                className="input input-sm"
                                id="est-hasta"
                                type="date"
                                value={filtrosEstadisticas.hasta}
                                onChange={(event) => cambiarFiltroEstadisticas('hasta', event.target.value)}
                            />
                        </div>
                    </div>

                    <p className="small muted" style={{ marginBottom: 0, marginTop: 8 }}>
                        Las estadísticas se recalculan automáticamente al cambiar los filtros. Los balances y la lista de
                        gastos siempre tienen en cuenta todos los gastos del grupo.
                    </p>
                </div>

                {errorEstadisticas && <div className="alert alert-error">{errorEstadisticas}</div>}

                {!estadisticas && cargandoEstadisticas && (
                    <div className="empty">Calculando estadísticas...</div>
                )}

                {estadisticas && (
                    <>
                        {cargandoEstadisticas && (
                            <div className="small muted">Actualizando estadísticas...</div>
                        )}

                        <div className="stats-row">
                            <div className="stat primary">
                                <div className="stat-label">Total gastado</div>
                                <div className="stat-value">{formatearMoneda(estadisticas.total_gastado, moneda)}</div>
                            </div>
                            <div className="stat">
                                <div className="stat-label">Cantidad de gastos</div>
                                <div className="stat-value">{estadisticas.cantidad_gastos}</div>
                            </div>
                            <div className="stat">
                                <div className="stat-label">Promedio por gasto</div>
                                <div className="stat-value">
                                    {formatearMoneda(estadisticas.promedio_por_gasto, moneda)}
                                </div>
                            </div>
                        </div>

                        {estadisticas.cantidad_gastos === 0 ? (
                            <div className="empty">
                                <strong>No hay gastos para los filtros seleccionados</strong>
                                {hayFiltrosEstadisticas
                                    ? 'Probá limpiando los filtros o ampliando el rango de fechas.'
                                    : 'Cargá gastos en la pestaña «Gastos» para ver las estadísticas y los gráficos.'}
                            </div>
                        ) : (
                            <div className="grid grid-2">
                                <div className="card">
                                    <h2 className="card-title">Gastos por categoría</h2>
                                    <div className="donut-wrap">
                                        <div
                                            className="donut"
                                            style={{ background: gradienteDonut(estadisticas.por_categoria) }}
                                        >
                                            <div className="donut-center">
                                                <div>
                                                    <strong>
                                                        {estadisticas.por_categoria[0]
                                                            ? `${estadisticas.por_categoria[0].porcentaje}%`
                                                            : '0%'}
                                                    </strong>
                                                    {estadisticas.por_categoria[0]
                                                        ? estadisticas.por_categoria[0].categoria
                                                        : 'Sin datos'}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="legend">
                                            {estadisticas.por_categoria.map((item, indice) => (
                                                <div className="legend-item" key={item.categoria}>
                                                    <span
                                                        className="legend-dot"
                                                        style={{
                                                            background: COLORES_GRAFICO[indice % COLORES_GRAFICO.length]
                                                        }}
                                                    ></span>
                                                    <span className="legend-name" title={item.categoria}>
                                                        {item.categoria}
                                                    </span>
                                                    <span className="legend-value">
                                                        {formatearMoneda(item.total, moneda)} · {item.porcentaje}%
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="card">
                                    <h2 className="card-title">Gastos por mes</h2>
                                    {renderBarras(
                                        estadisticas.por_mes,
                                        (item) => formatearMes(item.mes),
                                        (item) => item.total,
                                        (item) => item.mes
                                    )}
                                </div>

                                <div className="card">
                                    <h2 className="card-title">¿Quién pagó los gastos?</h2>
                                    {renderBarras(
                                        estadisticas.por_pagador,
                                        (item) => item.nombre,
                                        (item) => item.total,
                                        (item) => item.persona_id,
                                        (item) => colorPersona(personaPorId(item.persona_id) ?? item)
                                    )}
                                </div>

                                <div className="card">
                                    <h2 className="card-title">Cuánto le corresponde a cada persona</h2>
                                    {renderBarras(
                                        estadisticas.por_persona,
                                        (item) => item.nombre,
                                        (item) => item.le_corresponde,
                                        (item) => item.persona_id,
                                        (item) => colorPersona(personaPorId(item.persona_id) ?? item)
                                    )}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        )
    }

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <Link to="/cuentas-claras" className="back-link">← Volver a Cuentas Claras</Link>

                <div className="page-header">
                    <div>
                        <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                            <span className={`badge ${esCreador ? 'badge-primary' : 'badge-info'}`}>
                                {esCreador ? 'Creador' : 'Integrante'}
                            </span>
                            <span className="badge badge-neutral">Moneda: {moneda}</span>
                        </div>
                        <div className="title-with-info">
                            <h1 className="page-title">{grupo.nombre}</h1>
                            {grupo.descripcion && (
                                <InfoTooltip etiqueta="Descripción del grupo">
                                    {grupo.descripcion}
                                </InfoTooltip>
                            )}
                        </div>
                    </div>

                    {esCreador && !editandoGrupo && (
                        <button type="button" className="btn btn-secondary" onClick={iniciarEdicionGrupo}>
                            Editar grupo
                        </button>
                    )}
                </div>

                {editandoGrupo && (
                    <form className="card" style={{ marginBottom: 16 }} onSubmit={handleGuardarGrupo}>
                        <h2 className="card-title">Editar datos del grupo</h2>
                        <div className="form-grid">
                            <div className="field">
                                <label htmlFor="grupo-edit-nombre">Nombre</label>
                                <input
                                    className="input"
                                    id="grupo-edit-nombre"
                                    value={formGrupo.nombre}
                                    onChange={(event) => setFormGrupo({ ...formGrupo, nombre: event.target.value })}
                                />
                            </div>
                            <div className="field">
                                <label htmlFor="grupo-edit-moneda">Moneda</label>
                                <input
                                    className="input"
                                    id="grupo-edit-moneda"
                                    list="monedas-grupo"
                                    maxLength={10}
                                    value={formGrupo.moneda}
                                    onChange={(event) => setFormGrupo({ ...formGrupo, moneda: event.target.value })}
                                />
                                <datalist id="monedas-grupo">
                                    {['ARS', 'USD', 'EUR', 'BRL', 'UYU'].map((opcion) => (
                                        <option key={opcion} value={opcion} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="field field-full">
                                <label htmlFor="grupo-edit-descripcion">Descripción</label>
                                <input
                                    className="input"
                                    id="grupo-edit-descripcion"
                                    value={formGrupo.descripcion}
                                    onChange={(event) => setFormGrupo({ ...formGrupo, descripcion: event.target.value })}
                                />
                            </div>
                        </div>

                        {errorGrupo && <div className="alert alert-error mt-8">{errorGrupo}</div>}

                        <div className="form-actions">
                            <button type="submit" className="btn btn-primary" disabled={guardandoGrupo}>
                                {guardandoGrupo ? 'Guardando...' : 'Guardar cambios'}
                            </button>
                            <button type="button" className="btn btn-secondary" onClick={() => setEditandoGrupo(false)}>
                                Cancelar
                            </button>
                        </div>
                    </form>
                )}

                {error && <div className="alert alert-error mb-12">{error}</div>}
                {mensaje && <div className="alert alert-success mb-12">{mensaje}</div>}

                <div className="stats-row" style={{ marginBottom: 18 }}>
                    <div className="stat primary">
                        <div className="stat-label">Total gastado</div>
                        <div className="stat-value" style={{ fontSize: '1.2rem' }}>
                            {formatearMoneda(balancesData?.total_gastado ?? resumen.total_gastado, moneda)}
                        </div>
                    </div>
                    <div className="stat">
                        <div className="stat-label">Personas</div>
                        <div className="stat-value">{personas.length}</div>
                    </div>
                    <div className="stat">
                        <div className="stat-label">Gastos</div>
                        <div className="stat-value">{gastos.length}</div>
                    </div>
                    <div
                        className={`stat ${
                            miBalance
                                ? miBalance.balance > 0
                                    ? 'success'
                                    : miBalance.balance < 0
                                        ? 'danger'
                                        : ''
                                : ''
                        }`}
                    >
                        <div className="stat-label">Tu saldo</div>
                        <div className="stat-value" style={{ fontSize: '1.2rem' }}>
                            {miBalance ? formatearBalance(miBalance.balance, moneda) : formatearMoneda(0, moneda)}
                        </div>
                    </div>
                </div>

                <div className="tabs">
                    <button
                        type="button"
                        className={`tab${tab === 'personas' ? ' active' : ''}`}
                        onClick={() => setTab('personas')}
                    >
                        Personas <span className="tab-count">{personas.length}</span>
                    </button>
                    <button
                        type="button"
                        className={`tab${tab === 'gastos' ? ' active' : ''}`}
                        onClick={() => setTab('gastos')}
                    >
                        Gastos <span className="tab-count">{gastos.length}</span>
                    </button>
                    <button
                        type="button"
                        className={`tab${tab === 'balances' ? ' active' : ''}`}
                        onClick={() => setTab('balances')}
                    >
                        Balances
                    </button>
                    <button
                        type="button"
                        className={`tab${tab === 'estadisticas' ? ' active' : ''}`}
                        onClick={() => setTab('estadisticas')}
                    >
                        Estadísticas
                    </button>
                </div>

                {tab === 'personas' && renderPersonasTab()}
                {tab === 'gastos' && renderGastosTab()}
                {tab === 'balances' && renderBalancesTab()}
                {tab === 'estadisticas' && renderEstadisticasTab()}
            </main>
        </div>
    )
}
