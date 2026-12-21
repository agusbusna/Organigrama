import { Navigate, Outlet, useParams } from 'react-router'
import { useAuth } from '../Context/AuthContext'

export default function AuthMiddelware() {
    const access_token = localStorage.getItem('access_token')
    const { guest } = useAuth()

    if (!access_token) {
        if (guest?.espacio_id) {
            return <Navigate to={`/espacios/${guest.espacio_id}`} replace />
        }
        return <Navigate to='/login' replace />
    }

    return <Outlet />
}

/* Permite entrar a /espacios/:espacioId tanto a usuarios registrados
   como a invitados acotados a ese unico Espacio. */
export function EspacioAccessMiddleware() {
    const { espacioId } = useParams()
    const access_token = localStorage.getItem('access_token')
    const { guest } = useAuth()

    if (access_token) {
        return <Outlet />
    }

    if (guest?.espacio_id) {
        if (espacioId && String(guest.espacio_id) !== String(espacioId)) {
            return <Navigate to={`/espacios/${guest.espacio_id}`} replace />
        }
        return <Outlet />
    }

    return <Navigate to='/login' replace />
}
