import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../../Context/AuthContext'
import { aceptarInvitacion, obtenerInvitacionPublica } from '../../services/espacioService'
import { infoTipoEspacio } from '../../utils/espacios'
import './InvitacionScreen.css'

export default function InvitacionScreen() {
    const { token } = useParams()
    const navigate = useNavigate()
    const { user, enterAsGuest } = useAuth()

    const [info, setInfo] = useState(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState('')
    const [nombre, setNombre] = useState('')
    const [participanteId, setParticipanteId] = useState('')
    const [enviando, setEnviando] = useState(false)

    useEffect(() => {
        let activo = true
        obtenerInvitacionPublica(token).then((res) => {
            if (!activo) return
            if (res.ok) {
                setInfo(res.data)
                setError('')
            } else {
                setError(res.message)
            }
            setCargando(false)
        })
        return () => { activo = false }
    }, [token])

    async function handleEntrar(event) {
        event.preventDefault()
        setError('')

        if (!user && !participanteId && !nombre.trim()) {
            setError('Escribí tu nombre o elegí uno de la lista')
            return
        }

        setEnviando(true)
        const payload = {}
        if (participanteId) payload.participante_id = participanteId
        else if (nombre.trim()) payload.nombre = nombre.trim()

        const res = await aceptarInvitacion(token, payload)
        setEnviando(false)

        if (!res.ok) {
            setError(res.message)
            return
        }

        if (res.data.modo === 'invitado' && res.data.guest_token) {
            enterAsGuest(res.data.guest_token)
        }

        navigate(`/espacios/${res.data.espacio_id}`, { replace: true })
    }

    if (cargando) {
        return (
            <div className="invitacion-page">
                <div className="card invitacion-card"><div className="empty">Validando invitación...</div></div>
            </div>
        )
    }

    if (!info) {
        return (
            <div className="invitacion-page">
                <div className="card invitacion-card">
                    <h1>Invitación no disponible</h1>
                    <div className="alert alert-error">{error || 'El link no es válido o fue revocado.'}</div>
                    <p className="mt-16 mb-0">
                        <Link to="/login" className="btn btn-primary btn-block">Ir a iniciar sesión</Link>
                    </p>
                </div>
            </div>
        )
    }

    const tipoInfo = infoTipoEspacio(info.espacio.tipo)
    const disponibles = info.participantes_disponibles || []

    return (
        <div className="invitacion-page">
            <form className="card invitacion-card" onSubmit={handleEntrar}>
                <span className={`badge ${tipoInfo.badge}`}>{tipoInfo.etiqueta}</span>
                <h1 className="invitacion-titulo">{info.espacio.nombre}</h1>
                <p className="muted small mt-0">
                    {user
                        ? `Vas a entrar con tu cuenta (${user.name || user.email}).`
                        : 'Te invitaron a este espacio. Podés entrar sin crear cuenta, solo con tu nombre.'}
                </p>

                {disponibles.length > 0 && (
                    <div className="field mb-12">
                        <label htmlFor="inv-participante">¿Ya figurás en la lista? (opcional)</label>
                        <select
                            className="select"
                            id="inv-participante"
                            value={participanteId}
                            onChange={(e) => setParticipanteId(e.target.value)}
                        >
                            <option value="">Soy nuevo / crear mi nombre</option>
                            {disponibles.map((p) => (
                                <option key={p._id} value={p._id}>{p.nombre}</option>
                            ))}
                        </select>
                    </div>
                )}

                {!participanteId && (
                    <div className="field mb-12">
                        <label htmlFor="inv-nombre">{user ? 'Tu nombre en el espacio (opcional)' : 'Tu nombre'}</label>
                        <input
                            className="input"
                            id="inv-nombre"
                            placeholder={user ? user.name : 'Ej: Lucas'}
                            value={nombre}
                            onChange={(e) => setNombre(e.target.value)}
                        />
                    </div>
                )}

                {error && <div className="alert alert-error mb-12">{error}</div>}

                <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={enviando}>
                    {enviando ? 'Entrando...' : 'Entrar al espacio'}
                </button>

                {!user && (
                    <p className="small muted text-center mt-16 mb-0" style={{ textAlign: 'center' }}>
                        ¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link>
                    </p>
                )}
            </form>
        </div>
    )
}
