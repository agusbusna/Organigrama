import { formatearFechaHora } from '../../utils/formato'
import './ChecklistItem.css'

/* Fila de checklist reutilizable para listas normales (etapa 1 / etapa 2) y
   para listas de evento. Incluye el boton de tilde, datos del item, contenido
   extra (ej. responsables) y el formulario de edicion en linea. */
export default function ChecklistItem({
    item,
    marcado,
    etapa = 2,
    nombreEtapa,
    fecha,
    onToggle,
    toggleDisabled = false,
    toggleTitle,
    puedeEditar = false,
    editando = false,
    edicionItem,
    onChangeEdicion,
    onGuardarEdicion,
    onCancelarEdicion,
    onEditar,
    onEliminar,
    mostrarCantidad = true,
    mostrarDirecto = true,
    editorExtra = null,
    children = null
}) {
    if (puedeEditar && editando) {
        return (
            <div className="check-item editing">
                <div className="item-body">
                    <div className="form-grid">
                        <div className="field">
                            <label>Nombre</label>
                            <input
                                className="input input-sm"
                                value={edicionItem.nombre}
                                onChange={(event) => onChangeEdicion({ ...edicionItem, nombre: event.target.value })}
                            />
                        </div>
                        <div className="field">
                            <label>Cantidad</label>
                            <input
                                className="input input-sm"
                                type="number"
                                min="0.01"
                                step="any"
                                value={edicionItem.cantidad}
                                onChange={(event) => onChangeEdicion({ ...edicionItem, cantidad: event.target.value })}
                            />
                        </div>
                        <div className="field">
                            <label>Notas</label>
                            <input
                                className="input input-sm"
                                value={edicionItem.notas}
                                onChange={(event) => onChangeEdicion({ ...edicionItem, notas: event.target.value })}
                            />
                        </div>
                    </div>
                    {editorExtra}
                    <div className="row mt-8">
                        <button type="button" className="btn btn-primary btn-sm" onClick={onGuardarEdicion}>
                            Guardar
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancelarEdicion}>
                            Cancelar
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    const fechaMostrar = fecha !== undefined ? fecha : (etapa === 1 ? item.fecha_etapa_1 : item.fecha_etapa_2)
    const tituloToggle = toggleTitle ?? (marcado ? 'Desmarcar' : `Marcar como ${nombreEtapa.toLowerCase()}`)

    return (
        <div className={`check-item ${marcado ? 'done' : ''}`}>
            <button
                type="button"
                className={`check-btn ${marcado ? 'checked' : ''} ${etapa === 2 ? 'stage-2' : ''}`}
                onClick={onToggle}
                disabled={toggleDisabled}
                title={tituloToggle}
                aria-label={marcado ? `Desmarcar ${item.nombre}` : `Marcar ${item.nombre} como ${nombreEtapa.toLowerCase()}`}
            >
                {marcado ? '✓' : ''}
            </button>

            <div className="item-body">
                <div className="item-name">
                    {item.nombre}{' '}
                    {mostrarCantidad && <span className="badge badge-neutral">x{item.cantidad}</span>}
                    {mostrarDirecto && item.directo_a_cargar && (
                        <>
                            {' '}
                            <span className="badge badge-info" title="Se agregó directo a la vista Cargar (ya lo tenés en casa)">
                                Ya en casa
                            </span>
                        </>
                    )}
                </div>
                {(item.notas || fechaMostrar) && (
                    <div className="item-meta">
                        {item.notas}
                        {item.notas && fechaMostrar ? ' · ' : ''}
                        {fechaMostrar ? `${nombreEtapa} el ${formatearFechaHora(fechaMostrar)}` : ''}
                    </div>
                )}
                {children}
            </div>

            {puedeEditar && (onEditar || onEliminar) && (
                <div className="item-actions">
                    {onEditar && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={onEditar}>
                            Editar
                        </button>
                    )}
                    {onEliminar && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={onEliminar}>
                            Eliminar
                        </button>
                    )}
                </div>
            )}
        </div>
    )
}
