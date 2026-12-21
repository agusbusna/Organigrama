import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../../Context/AuthContext'
import './Encabezado.css'

export default function Encabezado() {
    const { user, guest, esInvitado, logout } = useAuth()
    const navigate = useNavigate()

    function handleLogout() {
        logout()
        navigate('/login')
    }

    const claseNav = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`

    return (
        <>
            <header className="topbar">
                <div className="topbar-inner">
                    <Link to={esInvitado ? `/espacios/${guest.espacio_id}` : '/home'} className="brand">
                        <span className="brand-dot"></span>
                        Organigrama
                    </Link>

                    {!esInvitado && (
                        <nav className="nav-links" aria-label="Navegación principal">
                            <NavLink to="/home" end className={claseNav}>Inicio</NavLink>
                            <NavLink to="/espacios" className={claseNav}>Espacios</NavLink>
                            <NavLink to="/listas" className={claseNav}>Listas</NavLink>
                            <NavLink to="/plantillas" className={claseNav}>Plantillas</NavLink>
                            <NavLink to="/cuentas-claras" className={claseNav}>Cuentas</NavLink>
                        </nav>
                    )}

                    {esInvitado ? (
                        <div className="topbar-user">
                            <span className="badge badge-warning">Invitado: {guest?.name}</span>
                            <Link to="/register" className="btn btn-sm btn-primary">
                                Crear cuenta
                            </Link>
                            <button type="button" className="btn btn-sm btn-logout" onClick={handleLogout}>
                                Salir
                            </button>
                        </div>
                    ) : (
                        <div className="topbar-user">
                            <span className="topbar-user-name">{user?.name || user?.email}</span>
                            <button type="button" className="btn btn-sm btn-logout" onClick={handleLogout}>
                                Cerrar sesión
                            </button>
                        </div>
                    )}
                </div>
            </header>

            {!esInvitado && (
                <nav className="bottom-nav" aria-label="Navegación móvil">
                    <NavLink to="/home" end className={({ isActive }) => `bottom-nav-link${isActive ? ' active' : ''}`}>
                        Inicio
                    </NavLink>
                    <NavLink to="/espacios" className={({ isActive }) => `bottom-nav-link${isActive ? ' active' : ''}`}>
                        Espacios
                    </NavLink>
                    <NavLink to="/listas" className={({ isActive }) => `bottom-nav-link${isActive ? ' active' : ''}`}>
                        Listas
                    </NavLink>
                    <NavLink to="/plantillas" className={({ isActive }) => `bottom-nav-link${isActive ? ' active' : ''}`}>
                        Plantillas
                    </NavLink>
                    <NavLink to="/cuentas-claras" className={({ isActive }) => `bottom-nav-link${isActive ? ' active' : ''}`}>
                        Cuentas
                    </NavLink>
                </nav>
            )}
        </>
    )
}
