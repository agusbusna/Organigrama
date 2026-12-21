import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import decodeToken from '../utils/decodeToken'
import { reclamarInvitado } from '../services/espacioService'

const AuthContext = createContext(null)

function obtenerUsuarioDesdeToken(token) {
    if (!token) return null

    const datos = decodeToken(token)
    if (!datos || datos.tipo === 'invitado') return null

    return {
        id: datos.id,
        name: datos.name,
        email: datos.email
    }
}

function obtenerInvitadoDesdeToken(token) {
    if (!token) return null

    const datos = decodeToken(token)
    if (!datos || datos.tipo !== 'invitado') return null

    return {
        espacio_id: datos.espacio_id,
        participante_id: datos.participante_id,
        name: datos.name,
        rol: datos.rol || 'participante',
        es_invitado: true
    }
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() =>
        obtenerUsuarioDesdeToken(localStorage.getItem('access_token'))
    )
    const [guest, setGuest] = useState(() =>
        obtenerInvitadoDesdeToken(localStorage.getItem('guest_token'))
    )

    /* Guarda el token de sesión en localStorage y reclama automaticamente
       si habia un perfil de invitado previo en este navegador. */
    const loginUser = useCallback(async (access_token) => {
        localStorage.setItem('access_token', access_token)
        setUser(obtenerUsuarioDesdeToken(access_token))

        const guestToken = localStorage.getItem('guest_token')
        if (guestToken) {
            const res = await reclamarInvitado(guestToken, access_token)
            if (res.ok) {
                localStorage.removeItem('guest_token')
                setGuest(null)
            }
        }
    }, [])

    const enterAsGuest = useCallback((guest_token) => {
        localStorage.setItem('guest_token', guest_token)
        setGuest(obtenerInvitadoDesdeToken(guest_token))
    }, [])

    const clearGuestSession = useCallback(() => {
        localStorage.removeItem('guest_token')
        setGuest(null)
    }, [])

    /* Cierra la sesión: elimina los tokens y limpia el usuario/invitado */
    const logout = useCallback(() => {
        localStorage.removeItem('access_token')
        localStorage.removeItem('guest_token')
        setUser(null)
        setGuest(null)
    }, [])

    const value = useMemo(
        () => ({
            user,
            guest,
            esInvitado: !user && Boolean(guest),
            loginUser,
            enterAsGuest,
            clearGuestSession,
            logout
        }),
        [user, guest, loginUser, enterAsGuest, clearGuestSession, logout]
    )

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}

/* Hook para consumir el contexto desde cualquier componente */
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('useAuth debe usarse dentro de un AuthProvider')
    }

    return context
}

// eslint-disable-next-line react-refresh/only-export-components
export { AuthContext }
export default AuthProvider
