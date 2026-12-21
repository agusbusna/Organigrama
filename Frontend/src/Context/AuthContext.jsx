import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import decodeToken from '../utils/decodeToken'

const AuthContext = createContext(null)

function obtenerUsuarioDesdeToken(token) {
    if (!token) return null

    const datos = decodeToken(token)
    if (!datos) return null

    return {
        id: datos.id,
        name: datos.name,
        email: datos.email
    }
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() =>
        obtenerUsuarioDesdeToken(localStorage.getItem('access_token'))
    )

    /* Guarda el token de sesión en localStorage y actualiza los datos del usuario */
    const loginUser = useCallback((access_token) => {
        localStorage.setItem('access_token', access_token)
        setUser(obtenerUsuarioDesdeToken(access_token))
    }, [])

    /* Cierra la sesión: elimina el token y limpia el usuario */
    const logout = useCallback(() => {
        localStorage.removeItem('access_token')
        setUser(null)
    }, [])

    const value = useMemo(
        () => ({
            user,
            loginUser,
            logout
        }),
        [user, loginUser, logout]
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
