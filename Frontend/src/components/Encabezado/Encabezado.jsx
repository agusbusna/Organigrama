import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../../Context/AuthContext'
import './Encabezado.css'

export default function Encabezado() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    function handleLogout() {
        logout()
        navigate('/login')
    }

    const claseNav = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`

    return (
        <header className="topbar">
            <div className="topbar-inner">
                <Link to="/home" className="brand">
                    <span className="brand-dot"></span>
                    Organigrama
                </Link>

                <nav className="nav-links">
                    <NavLink to="/home" end className={claseNav}>Inicio</NavLink>
                    <NavLink to="/listas" className={claseNav}>Listas</NavLink>
                    <NavLink to="/plantillas" className={claseNav}>Plantillas</NavLink>
                    <NavLink to="/cuentas-claras" className={claseNav}>Cuentas Claras</NavLink>
                </nav>

                <div className="topbar-user">
                    <span>{user?.name || user?.email}</span>
                    <button type="button" className="btn btn-sm btn-logout" onClick={handleLogout}>
                        Cerrar sesión
                    </button>
                </div>
            </div>
        </header>
    )
}
