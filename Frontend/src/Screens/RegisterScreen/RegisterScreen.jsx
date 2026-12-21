import useForm from '../../hooks/useForm'
import { register } from '../../services/authService'
import useRequest from '../../hooks/useRequest'
import { Link, useNavigate } from 'react-router'
import './RegisterScreen.css'

export default function RegisterScreen() {
    const navigate = useNavigate()
    const {formState, onChangeInput} = useForm({
        name: '',
        email: '',
        password: ''
    })

    const {loading, response, error, sendRequest} = useRequest()

    function handleSubmitRegister(event){
        event.preventDefault()

        sendRequest(
            ()=> {
                return register(formState.name, formState.email, formState.password)
            }
        )
    }

    if (response && response.ok){
        setTimeout(
            ()=>{
                navigate('/login')
            },
            2000
        )
    }
    return (
        <div className="auth-page">
            <div className="card auth-card">
                <h1>Creá tu cuenta</h1>
                <p className="auth-subtitle">Registrate para organizar tus listas y dividir gastos con amigos.</p>

                <form onSubmit={handleSubmitRegister}>
                    <div>
                        <label htmlFor="name">Nombre</label>
                        <input
                            className="input"
                            type="text"
                            id='name'
                            name='name'
                            placeholder="Tu nombre"
                            value={formState.name}
                            onChange={onChangeInput}/>
                    </div>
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
                            placeholder="Elegí una contraseña"
                            value={formState.password}
                            onChange={onChangeInput}/>
                    </div>
                    {
                        response && !loading && <div className="alert alert-success">Registrado exitosamente. Te llevamos al inicio de sesión...</div>
                    }
                    {
                        error && !loading && <div className="alert alert-error">Error: {error}</div>
                    }

                    {
                        loading
                        ? <button className="btn btn-primary btn-block" disabled>Cargando...</button>
                        : <button className="btn btn-primary btn-block" type='submit'>Registrarme</button>
                    }
                </form>

                <p className="auth-footer">
                    ¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link>
                </p>
            </div>
        </div>
    )
}
