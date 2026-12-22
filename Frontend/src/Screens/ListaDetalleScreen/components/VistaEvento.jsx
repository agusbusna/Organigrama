import { memo } from 'react'
import PersonaPill from '../../../components/PersonaPill/PersonaPill'
import SelectorColor from '../../../components/SelectorColor/SelectorColor'
import { colorSeguro } from '../../../utils/colores'
import FilaItemEvento from './FilaItemEvento'

function VistaEvento({
    lista,
    datos,
    setTabEvento,
    puedeEditar,
    responsablesCatalogo,
    itemsOcupados,
    editandoItemId,
    onToggleDirecto,
    onToggleEvento,
    onAbrirEdicionItem,
    onCerrarEdicionItem,
    onGuardarEdicionItem,
    onEliminarItem,
    onCrearResponsable,
    onCambiarColorResponsable,
    mostrarDirecto = false,
    mensajeVacio
}) {
    const {
        items,
        gruposResponsables,
        tabsEvento,
        tabEventoActual,
        tabEventoInfo,
        entradasPendientes,
        entradasListas,
        tabEventoCompleta
    } = datos

    function renderFilaEvento(item, relacion) {
        return (
            <FilaItemEvento
                key={item._id}
                item={item}
                etapa={2}
                relacionActiva={relacion}
                nombreEtapa={lista.nombre_etapa_1}
                nombreEtapa2={lista.nombre_etapa_2}
                mostrarResponsables
                mostrarDirecto={mostrarDirecto}
                puedeEditar={puedeEditar}
                ocupado={itemsOcupados.has(String(item._id))}
                editando={editandoItemId === item._id}
                responsablesCatalogo={responsablesCatalogo}
                onToggleDirecto={onToggleDirecto}
                onToggleEvento={onToggleEvento}
                onAbrirEdicion={onAbrirEdicionItem}
                onCerrarEdicion={onCerrarEdicionItem}
                onGuardarEdicion={onGuardarEdicionItem}
                onEliminar={onEliminarItem}
                onCrearResponsable={onCrearResponsable}
                onCambiarColorResponsable={onCambiarColorResponsable}
            />
        )
    }

    return (
        <>
            {gruposResponsables.length > 0 && (
                <div className="resp-color-strip">
                    <span className="small muted">Color de responsables:</span>
                    <div className="resp-color-strip-items">
                        {gruposResponsables.map((grupo) => (
                            <span key={grupo.id} className="resp-color-item">
                                <PersonaPill nombre={grupo.nombre} color={grupo.color} />
                                <SelectorColor
                                    color={grupo.color}
                                    onChange={(color) => onCambiarColorResponsable(grupo, color)}
                                    titulo={`Elegir color de ${grupo.nombre}`}
                                />
                            </span>
                        ))}
                    </div>
                </div>
            )}

            <div className="tabs" role="tablist" aria-label="Responsables">
                {tabsEvento.map((opcion) => {
                    const esTabResponsable = opcion.id.startsWith('resp:')
                    const colorTab = opcion.color ? colorSeguro(opcion.color) : null
                    const activa = tabEventoActual === opcion.id

                    return (
                        <button
                            key={opcion.id}
                            type="button"
                            role="tab"
                            aria-selected={activa}
                            className={`tab${esTabResponsable ? ' tab-responsable' : ''}${activa ? ' active' : ''}`}
                            style={colorTab && activa
                                ? { color: colorTab, borderBottomColor: colorTab }
                                : undefined}
                            onClick={() => setTabEvento(opcion.id)}
                        >
                            {esTabResponsable && colorTab && (
                                <span
                                    className="persona-dot"
                                    style={{ background: colorTab }}
                                    aria-hidden="true"
                                ></span>
                            )}
                            {opcion.etiqueta}
                            <span className="tab-count">{opcion.hechos}/{opcion.total}</span>
                        </button>
                    )
                })}
            </div>

            <div className="card">
                <div className="stack">
                    {items.length === 0 && (
                        <div className="empty">
                            <strong>La lista está vacía</strong>
                            {mensajeVacio || 'Agregá tu primer ítem con el formulario de arriba.'}
                        </div>
                    )}

                    {tabEventoCompleta && (
                        <div className="alert alert-success">
                            {tabEventoActual === 'todos'
                                ? `¡Todo listo! No quedan ítems pendientes en «${lista.nombre_etapa_2}».`
                                : tabEventoActual === 'sin-asignar'
                                    ? 'Todos los ítems sin asignar están marcados.'
                                    : `¡${tabEventoInfo?.etiqueta} ya marcó todos sus ítems!`}
                        </div>
                    )}

                    {entradasPendientes.length > 0 && (
                        <div>
                            <h3 className="section-title">Pendientes ({entradasPendientes.length})</h3>
                            <div className="check-list">
                                {entradasPendientes.map(({ item, relacion }) => renderFilaEvento(item, relacion))}
                            </div>
                        </div>
                    )}

                    {entradasListas.length > 0 && (
                        <div>
                            <h3 className="section-title">{lista.nombre_etapa_2} ({entradasListas.length})</h3>
                            <div className="check-list">
                                {entradasListas.map(({ item, relacion }) => renderFilaEvento(item, relacion))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    )
}

export default memo(VistaEvento)
