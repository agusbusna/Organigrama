import { memo, useState } from 'react'

function PanelCompartir({
    visible,
    compartidos,
    compartidoOcupadoId,
    errorCompartir,
    setErrorCompartir,
    onCompartir,
    onCambiarPermiso,
    onQuitarCompartido
}) {
    const [formCompartir, setFormCompartir] = useState({ email: '', permiso: 'editar' })
    const [compartiendo, setCompartiendo] = useState(false)

    async function handleCompartirLista(event) {
        event.preventDefault()
        setErrorCompartir('')

        if (!formCompartir.email.trim()) {
            setErrorCompartir('Ingresá el email del usuario con quien querés compartir la lista')
            return
        }

        setCompartiendo(true)
        const data = await onCompartir({
            email: formCompartir.email.trim(),
            permiso: formCompartir.permiso
        })
        setCompartiendo(false)

        if (!data.ok) {
            setErrorCompartir(data.message)
            return
        }

        setFormCompartir({ email: '', permiso: formCompartir.permiso })
    }

    if (!visible) return null

    return (
        <div className="card" style={{ marginBottom: 16 }}>
            <h2 className="card-title">Compartir lista</h2>
            <p className="muted small" style={{ marginTop: 0 }}>
                Compartila con otro usuario registrado. «Puede editar» le permite modificar los datos de la lista,
                agregar, editar y eliminar ítems y marcar checks. «Solo agregar» le permite únicamente sumar ítems nuevos.
                Solo vos, como creador, podés compartirla, quitar accesos, eliminarla o publicarla como plantilla.
            </p>

            <form onSubmit={handleCompartirLista}>
                <div className="form-grid">
                    <div className="field">
                        <label htmlFor="compartir-email">Email del usuario</label>
                        <input
                            className="input"
                            id="compartir-email"
                            type="email"
                            placeholder="Ej: juan@mail.com"
                            value={formCompartir.email}
                            onChange={(event) => setFormCompartir({ ...formCompartir, email: event.target.value })}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="compartir-permiso">Permiso</label>
                        <select
                            className="select"
                            id="compartir-permiso"
                            value={formCompartir.permiso}
                            onChange={(event) => setFormCompartir({ ...formCompartir, permiso: event.target.value })}
                        >
                            <option value="editar">Puede editar (lista, ítems y checks)</option>
                            <option value="agregar">Solo agregar ítems</option>
                        </select>
                    </div>
                    <div className="field">
                        <button type="submit" className="btn btn-primary" disabled={compartiendo}>
                            {compartiendo ? 'Compartiendo...' : 'Compartir'}
                        </button>
                    </div>
                </div>
                {errorCompartir && <div className="alert alert-error mt-8">{errorCompartir}</div>}
            </form>

            <hr className="divider" />

            <h3 className="section-title">Compartida con ({compartidos.length})</h3>
            {compartidos.length === 0 ? (
                <p className="small muted mb-0">Todavía no compartiste esta lista con nadie.</p>
            ) : (
                <div className="stack-sm">
                    {compartidos.map((compartido) => {
                        const usuario = compartido.fk_id_usuario || {}
                        const usuarioId = usuario._id ?? compartido.fk_id_usuario
                        const ocupado = compartidoOcupadoId === String(usuarioId)

                        return (
                            <div key={String(usuarioId)} className="persona-row">
                                <div className="row" style={{ gap: 10, minWidth: 0 }}>
                                    <div className="avatar">
                                        {(usuario.nombre || usuario.email || '?').trim().charAt(0).toUpperCase()}
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div className="strong">{usuario.nombre || 'Usuario'}</div>
                                        {usuario.email && <div className="small muted">{usuario.email}</div>}
                                    </div>
                                </div>
                                <div className="row">
                                    <select
                                        className="select input-sm"
                                        style={{ width: 'auto' }}
                                        value={compartido.permiso}
                                        disabled={ocupado}
                                        onChange={(event) => onCambiarPermiso(compartido, event.target.value)}
                                        aria-label={`Permiso de ${usuario.nombre || 'usuario'}`}
                                    >
                                        <option value="editar">Puede editar</option>
                                        <option value="agregar">Solo agregar</option>
                                    </select>
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        disabled={ocupado}
                                        onClick={() => onQuitarCompartido(compartido)}
                                    >
                                        Quitar acceso
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}

export default memo(PanelCompartir)
