import { useState } from 'react'
import PersonaPill from '../PersonaPill/PersonaPill'
import SelectorColor from '../SelectorColor/SelectorColor'
import './ResponsableSelector.css'

/* Selector multiple de responsables para listas de evento.
   - Permite agregar responsables existentes (selector) o crear uno nuevo escribiendo el nombre.
   - seleccionados: arreglo de ids de responsables.
   - onCrear(nombre): async, devuelve la respuesta de la API ({ ok, data: { responsable }, message }).
   - onCambiarColor(responsable, color): opcional, permite elegir el color de la pildora. */
export default function ResponsableSelector({
    disponibles = [],
    seleccionados = [],
    onChange,
    onCrear,
    onCambiarColor,
    disabled = false
}) {
    const [nuevoNombre, setNuevoNombre] = useState('')
    const [error, setError] = useState('')
    const [ocupado, setOcupado] = useState(false)

    const idsSeleccionados = seleccionados.map((id) => String(id))
    const seleccionadosInfo = seleccionados.map((id) => {
        const encontrado = disponibles.find((responsable) => String(responsable._id) === String(id))
        return encontrado || { _id: id, nombre: '...', color: null }
    })
    const disponiblesParaAgregar = disponibles.filter(
        (responsable) => !idsSeleccionados.includes(String(responsable._id))
    )
    const bloqueado = disabled || ocupado

    function agregarExistente(event) {
        const id = event.target.value

        if (!id || idsSeleccionados.includes(String(id))) return

        onChange([...seleccionados, id])
    }

    function quitar(id) {
        onChange(seleccionados.filter((actual) => String(actual) !== String(id)))
    }

    async function crearNuevo() {
        setError('')
        const nombre = nuevoNombre.trim()

        if (!nombre) {
            setError('Escribí el nombre del responsable')
            return
        }

        setOcupado(true)
        const data = await onCrear(nombre)
        setOcupado(false)

        if (!data.ok) {
            setError(data.message || 'No se pudo crear el responsable')
            return
        }

        const responsable = data.data.responsable
        const id = String(responsable._id)

        if (!idsSeleccionados.includes(id)) {
            onChange([...seleccionados, id])
        }

        setNuevoNombre('')
    }

    return (
        <div className="resp-selector">
            {seleccionadosInfo.length > 0 ? (
                <div className="resp-badges">
                    {seleccionadosInfo.map((responsable, indice) => (
                        <PersonaPill
                            key={String(responsable._id)}
                            nombre={responsable.nombre}
                            color={responsable.color}
                            indice={indice}
                            className="seleccionado"
                        >
                            <span>{responsable.nombre}</span>
                            {!disabled && onCambiarColor && (
                                <SelectorColor
                                    color={responsable.color}
                                    onChange={(color) => onCambiarColor(responsable, color)}
                                    titulo={`Elegir color de ${responsable.nombre}`}
                                    className="selector-color-en-pildora"
                                />
                            )}
                            {!disabled && (
                                <button
                                    type="button"
                                    className="persona-pill-remove"
                                    onClick={() => quitar(responsable._id)}
                                    aria-label={`Quitar ${responsable.nombre}`}
                                    title={`Quitar ${responsable.nombre}`}
                                >
                                    ×
                                </button>
                            )}
                        </PersonaPill>
                    ))}
                </div>
            ) : (
                <span className="small muted">Sin responsables (el ítem quedará en «Sin asignar»).</span>
            )}

            <div className="resp-selector-row">
                <select
                    className="select input-sm"
                    value=""
                    disabled={bloqueado || disponiblesParaAgregar.length === 0}
                    onChange={agregarExistente}
                    aria-label="Agregar responsable existente"
                >
                    <option value="">
                        {disponiblesParaAgregar.length > 0
                            ? 'Agregar responsable existente...'
                            : 'No hay más responsables para agregar'}
                    </option>
                    {disponiblesParaAgregar.map((responsable) => (
                        <option key={responsable._id} value={responsable._id}>
                            {responsable.nombre}
                        </option>
                    ))}
                </select>

                <input
                    className="input input-sm"
                    value={nuevoNombre}
                    disabled={bloqueado}
                    placeholder="O creá uno nuevo: ej. Agus"
                    aria-label="Nombre de un responsable nuevo"
                    onChange={(event) => setNuevoNombre(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault()
                            if (!bloqueado) crearNuevo()
                        }
                    }}
                />

                <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={bloqueado}
                    onClick={crearNuevo}
                >
                    {ocupado ? 'Creando...' : '+ Crear y asignar'}
                </button>
            </div>

            {error && <div className="small" style={{ color: 'var(--danger)' }}>{error}</div>}
        </div>
    )
}
