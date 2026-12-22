import { useState } from 'react'
import { resolverOpcionesLista } from '../utils/listaDerivados'

export default function EditarListaForm({ lista, opciones, onGuardar, onCancelar }) {
    const opcionesIniciales = opciones || resolverOpcionesLista(lista)
    const [formLista, setFormLista] = useState(() => ({
        titulo: lista.titulo,
        descripcion: lista.descripcion || '',
        opciones: { ...opcionesIniciales },
        nombre_etapa_1: lista.nombre_etapa_1 || 'Listo',
        nombre_etapa_2: lista.nombre_etapa_2 || 'Listo'
    }))
    const [errorLista, setErrorLista] = useState('')

    function handleChangeLista(event) {
        const { name, value } = event.target
        setFormLista((actual) => ({ ...actual, [name]: value }))
    }

    function toggleOpcion(campo) {
        setFormLista((actual) => {
            const opcionesNuevas = { ...actual.opciones, [campo]: !actual.opciones[campo] }
            let nombre_etapa_2 = actual.nombre_etapa_2

            if (campo === 'cargar') {
                if (opcionesNuevas.cargar && actual.nombre_etapa_1 === actual.nombre_etapa_2) {
                    nombre_etapa_2 = 'Cargado'
                } else if (!opcionesNuevas.cargar && actual.nombre_etapa_2 === 'Cargado') {
                    nombre_etapa_2 = 'Listo'
                }
            }

            return { ...actual, opciones: opcionesNuevas, nombre_etapa_2 }
        })
    }

    async function handleGuardarLista(event) {
        event.preventDefault()
        setErrorLista('')

        if (!formLista.titulo.trim()) {
            setErrorLista('El título no puede estar vacío')
            return
        }

        if (!formLista.nombre_etapa_2.trim()) {
            setErrorLista('El nombre del estado final no puede estar vacío')
            return
        }

        if (formLista.opciones.cargar && !formLista.nombre_etapa_1.trim()) {
            setErrorLista('El nombre de la etapa previa no puede estar vacío')
            return
        }

        const datos = {
            titulo: formLista.titulo,
            descripcion: formLista.descripcion,
            opciones: formLista.opciones,
            nombre_etapa_2: formLista.nombre_etapa_2
        }

        if (formLista.opciones.cargar) {
            datos.nombre_etapa_1 = formLista.nombre_etapa_1
        }

        const data = await onGuardar(datos)

        if (!data.ok) {
            setErrorLista(data.message)
        }
    }

    return (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleGuardarLista}>
            <h2 className="card-title">Editar datos de la lista</h2>
            <div className="form-grid">
                <div className="field">
                    <label htmlFor="lista-titulo">Título</label>
                    <input
                        className="input"
                        id="lista-titulo"
                        name="titulo"
                        value={formLista.titulo}
                        onChange={handleChangeLista}
                    />
                </div>
                <div className="field field-full">
                    <span className="field-label">Opciones de la lista</span>
                    <div className="row" style={{ gap: 16, flexWrap: 'wrap', marginTop: 6 }}>
                        <label className="check-option" htmlFor="lista-opcion-cargar">
                            <input
                                id="lista-opcion-cargar"
                                type="checkbox"
                                checked={formLista.opciones.cargar}
                                onChange={() => toggleOpcion('cargar')}
                            />
                            Etapa de carga previa
                        </label>
                        <label className="check-option" htmlFor="lista-opcion-responsables">
                            <input
                                id="lista-opcion-responsables"
                                type="checkbox"
                                checked={formLista.opciones.responsables}
                                onChange={() => toggleOpcion('responsables')}
                            />
                            Responsables por ítem
                        </label>
                    </div>
                    <span className="tiny muted">
                        Podés activar o desactivar las opciones en cualquier momento; los datos cargados se conservan.
                    </span>
                </div>
                {formLista.opciones.cargar && (
                    <div className="field">
                        <label htmlFor="etapa1">Nombre de la etapa previa</label>
                        <input
                            className="input"
                            id="etapa1"
                            name="nombre_etapa_1"
                            value={formLista.nombre_etapa_1}
                            onChange={handleChangeLista}
                        />
                    </div>
                )}
                <div className="field">
                    <label htmlFor="etapa2">
                        {formLista.opciones.cargar ? 'Nombre de la etapa final' : 'Nombre del estado del checklist'}
                    </label>
                    <input
                        className="input"
                        id="etapa2"
                        name="nombre_etapa_2"
                        value={formLista.nombre_etapa_2}
                        onChange={handleChangeLista}
                    />
                </div>
                <div className="field field-full">
                    <label htmlFor="lista-descripcion">Descripción</label>
                    <input
                        className="input"
                        id="lista-descripcion"
                        name="descripcion"
                        value={formLista.descripcion}
                        onChange={handleChangeLista}
                    />
                </div>
            </div>

            {errorLista && <div className="alert alert-error mt-8">{errorLista}</div>}

            <div className="form-actions">
                <button type="submit" className="btn btn-primary">Guardar cambios</button>
                <button type="button" className="btn btn-secondary" onClick={onCancelar}>
                    Cancelar
                </button>
            </div>
        </form>
    )
}
