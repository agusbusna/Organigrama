import { useEffect } from 'react'
import { login } from '../../services/authService'
import useForm from '../../hooks/useForm'
import useRequest from '../../hooks/useRequest'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../Context/AuthContext'
import './LoginScreen.css'

export default function LoginScreen() {
    const navigate = useNavigate()
    const { loginUser } = useAuth()
    const { formState, onChangeInput } = useForm({
        email: '',
        password: ''
    })

    const {loading, response, error, sendRequest} = useRequest()
    function handleSubmit(event) {
        event.preventDefault()

        sendRequest(
                    ()=> {
                        return login(formState.email, formState.password)
                    }
                )
    }

    useEffect(() => {
        if (response && response.ok) {
            loginUser(response.data.access_token)
            navigate('/home')
        }
    }, [response, loginUser, navigate])

    return (
        <div className="auth-page">
            <div className="card auth-card">
                <h1>Iniciar sesión</h1>
                <p className="auth-subtitle">Entrá para ver tus listas, plantillas y cuentas claras.</p>

                <form onSubmit={handleSubmit}>
                    <div>
                        <label htmlFor="email">Email</label>
                        <input
                            className="input"
                            type="email"
                            id='email'
                            name='email'
                            placeholder="tu@email.com"
                            value={formState.email}
                            onChange={onChangeInput} />
                    </div>
                    <div>
                        <label htmlFor="password">Contraseña</label>
                        <input
                            className="input"
                            type="password"
                            id='password'
                            name='password'
                            placeholder="Tu contraseña"
                            value={formState.password}
                            onChange={onChangeInput} />
                    </div>
                    {
                        response && !loading && <div className="alert alert-success">Inicio de sesión exitoso</div>
                    }
                    {
                        error && !loading && <div className="alert alert-error">Error: {error}</div>
                    }

                    {
                        loading
                            ? <button className="btn btn-primary btn-block" disabled>Cargando...</button>
                            : <button className="btn btn-primary btn-block" type='submit'>Iniciar sesión</button>
                    }
                </form>

                <p className="auth-footer">
                    ¿No tenés cuenta? <Link to="/register">Registrate</Link>
                </p>
            </div>
        </div>
    )
}
