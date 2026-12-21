import { Link } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { useAuth } from '../../Context/AuthContext'
import './HomeScreen.css'

export default function HomeScreen() {
    const { user } = useAuth()

    const modulos = [
        {
            titulo: 'Listas',
            descripcion: 'Listas de compras y listas generales con dos etapas: primero marcás lo que compraste o tenés listo y después confirmás lo que cargaste.',
            enlace: '/listas',
            boton: 'Ir a mis listas',
            badge: 'Compras y organización',
            claseBadge: 'badge-primary'
        },
        {
            titulo: 'Plantillas',
            descripcion: 'Listas públicas compartidas por la comunidad. Usá una plantilla para crear tu propia copia editable o proponé mejoras al creador.',
            enlace: '/plantillas',
            boton: 'Explorar plantillas',
            badge: 'Comunidad',
            claseBadge: 'badge-info'
        },
        {
            titulo: 'Cuentas Claras',
            descripcion: 'Dividí gastos en grupo: registrá quién pagó y entre quiénes se divide cada gasto, mirá quién debe a quién y analizá tus gastos con gráficos.',
            enlace: '/cuentas-claras',
            boton: 'Abrir Cuentas Claras',
            badge: 'Gastos compartidos',
            claseBadge: 'badge-success'
        }
    ]

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <div className="page-header">
                    <div>
                        <div className="title-with-info">
                            <h1 className="page-title">
                                ¡Hola{user?.name ? `, ${user.name}` : ''}!
                            </h1>
                            <InfoTooltip etiqueta="Para qué sirve este panel">
                                Este es tu panel de organización. Elegí uno de los módulos para empezar.
                            </InfoTooltip>
                        </div>
                    </div>
                </div>

                <div className="grid grid-3">
                    {modulos.map((modulo) => (
                        <article key={modulo.enlace} className="card lista-card home-module-card">
                            <div>
                                <span className={`badge ${modulo.claseBadge}`}>{modulo.badge}</span>
                                <h3 style={{ marginTop: 8 }}>{modulo.titulo}</h3>
                                <p className="muted small" style={{ marginBottom: 0 }}>
                                    {modulo.descripcion}
                                </p>
                            </div>
                            <div className="row" style={{ marginTop: 'auto' }}>
                                <Link to={modulo.enlace} className="btn btn-primary btn-block">
                                    {modulo.boton}
                                </Link>
                            </div>
                        </article>
                    ))}
                </div>

                {user && (
                    <p className="small muted mt-16" style={{ marginBottom: 0 }}>
                        Sesión iniciada como <span className="strong">{user.name || user.email}</span> ({user.email}).
                    </p>
                )}
            </main>
        </div>
    )
}
