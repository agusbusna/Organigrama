import { Link } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import InfoTooltip from '../../components/InfoTooltip/InfoTooltip'
import { useAuth } from '../../Context/AuthContext'
import './HomeScreen.css'

export default function HomeScreen() {
    const { user } = useAuth()

    const modulos = [
        {
            titulo: 'Espacios',
            descripcion: 'Organizá un viaje, evento, convivencia o compra en un solo lugar: participantes, listas y gastos juntos.',
            enlace: '/espacios',
            boton: 'Ir a mis espacios',
            badge: 'Nuevo · Todo en uno',
            claseBadge: 'badge-primary'
        },
        {
            titulo: 'Listas sueltas',
            descripcion: 'Listas rápidas sin Espacio: compras en dos etapas o checklists con responsables.',
            enlace: '/listas',
            boton: 'Ir a mis listas',
            badge: 'Compras y organización',
            claseBadge: 'badge-info'
        },
        {
            titulo: 'Plantillas',
            descripcion: 'Listas públicas de la comunidad. Usá una para crear tu copia editable o guardá tus listas.',
            enlace: '/plantillas',
            boton: 'Explorar plantillas',
            badge: 'Comunidad',
            claseBadge: 'badge-neutral'
        },
        {
            titulo: 'Cuentas Claras',
            descripcion: 'Tus grupos clásicos de gastos compartidos. También podés convertirlos en un Espacio.',
            enlace: '/cuentas-claras',
            boton: 'Abrir Cuentas Claras',
            badge: 'Grupos clásicos',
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
                                Desde acá podés organizar todo alrededor de un Espacio o seguir usando tus listas sueltas, plantillas y grupos clásicos.
                            </InfoTooltip>
                        </div>
                    </div>
                </div>

                <div className="grid grid-2">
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
