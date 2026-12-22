import { memo } from 'react'
import FilaItemEvento from './FilaItemEvento'
import VistaEvento from './VistaEvento'

/* Vista unica del detalle de lista. Se adapta a las opciones activas:
   - cargar: muestra pestañas de etapa previa y etapa final.
   - responsables: muestra filtros/colores y check por persona en la etapa final.
   - sin opciones: checklist simple de un solo check. */
function VistaLista({
    lista,
    opciones,
    datos,
    datosResponsables,
    tab,
    setTab,
    setTabResponsable,
    puedeEditar,
    responsablesCatalogo,
    itemsOcupados,
    editandoItemId,
    onToggleItem,
    onToggleEvento,
    onAbrirEdicionItem,
    onCerrarEdicionItem,
    onGuardarEdicionItem,
    onEliminarItem,
    onCrearResponsable,
    onCambiarColorResponsable
}) {
    function renderFila(item, etapa, marcado) {
        return (
            <FilaItemEvento
                key={item._id}
                item={item}
                etapa={etapa}
                marcado={marcado}
                nombreEtapa={lista.nombre_etapa_1}
                nombreEtapa2={lista.nombre_etapa_2}
                mostrarResponsables={opciones.responsables}
                mostrarDirecto={opciones.cargar}
                puedeEditar={puedeEditar}
                ocupado={itemsOcupados.has(String(item._id))}
                editando={editandoItemId === item._id}
                responsablesCatalogo={responsablesCatalogo}
                onToggleDirecto={onToggleItem}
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

    function renderResponsables(mensajeVacio) {
        return (
            <VistaEvento
                lista={lista}
                datos={datosResponsables}
                setTabEvento={setTabResponsable}
                puedeEditar={puedeEditar}
                responsablesCatalogo={responsablesCatalogo}
                itemsOcupados={itemsOcupados}
                editandoItemId={editandoItemId}
                onToggleDirecto={onToggleItem}
                onToggleEvento={onToggleEvento}
                onAbrirEdicionItem={onAbrirEdicionItem}
                onCerrarEdicionItem={onCerrarEdicionItem}
                onGuardarEdicionItem={onGuardarEdicionItem}
                onEliminarItem={onEliminarItem}
                onCrearResponsable={onCrearResponsable}
                onCambiarColorResponsable={onCambiarColorResponsable}
                mostrarDirecto={opciones.cargar}
                mensajeVacio={mensajeVacio}
            />
        )
    }

    if (!opciones.cargar) {
        if (opciones.responsables) {
            return renderResponsables()
        }

        return (
            <div className="card">
                <div className="stack">
                    {datos.items.length === 0 && (
                        <div className="empty">
                            <strong>La lista está vacía</strong>
                            Agregá tu primer ítem con el formulario de arriba.
                        </div>
                    )}

                    {datos.items.length > 0 && datos.paraCargar.length === 0 && (
                        <div className="alert alert-success">
                            ¡Todo listo! No quedan ítems pendientes en «{lista.nombre_etapa_2}».
                        </div>
                    )}

                    {datos.paraCargar.length > 0 && (
                        <div>
                            <h3 className="section-title">Pendientes ({datos.paraCargar.length})</h3>
                            <div className="check-list">
                                {datos.paraCargar.map((item) => renderFila(item, 2, false))}
                            </div>
                        </div>
                    )}

                    {datos.cargados.length > 0 && (
                        <div>
                            <h3 className="section-title">{lista.nombre_etapa_2} ({datos.cargados.length})</h3>
                            <div className="check-list">
                                {datos.cargados.map((item) => renderFila(item, 2, true))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )
    }

    const tabActual = tab === 'etapa2' ? 'etapa2' : 'etapa1'
    const {
        vistaCompra,
        items,
        itemsCompra,
        pendientesCompra,
        comprados,
        itemsEnCarga,
        paraCargar,
        cargados
    } = datos

    return (
        <>
            <div className="tabs">
                <button
                    type="button"
                    className={`tab ${tabActual === 'etapa1' ? 'active' : ''}`}
                    onClick={() => setTab('etapa1')}
                >
                    {vistaCompra}
                    <span className="tab-count">{comprados.length}/{itemsCompra.length}</span>
                </button>
                <button
                    type="button"
                    className={`tab ${tabActual === 'etapa2' ? 'active' : ''}`}
                    onClick={() => setTab('etapa2')}
                >
                    {lista.nombre_etapa_2}
                    <span className="tab-count">{cargados.length}/{itemsEnCarga.length}</span>
                </button>
            </div>

            {tabActual === 'etapa1' && (
                <div className="card">
                    <div className="stack">
                        {itemsCompra.length === 0 && (
                            <div className="empty">
                                {items.length === 0 ? (
                                    <>
                                        <strong>La lista está vacía</strong>
                                        Agregá tu primer ítem con el formulario de arriba.
                                    </>
                                ) : (
                                    <>
                                        <strong>No hay ítems en «{vistaCompra}»</strong>
                                        Todos los ítems se agregaron directo a «{lista.nombre_etapa_2}». Podés sumar ítems nuevos con el formulario de arriba.
                                    </>
                                )}
                            </div>
                        )}

                        {pendientesCompra.length > 0 && (
                            <div>
                                <h3 className="section-title">Pendientes ({pendientesCompra.length})</h3>
                                <div className="check-list">
                                    {pendientesCompra.map((item) => renderFila(item, 1, false))}
                                </div>
                            </div>
                        )}

                        {comprados.length > 0 && (
                            <div>
                                <h3 className="section-title">{lista.nombre_etapa_1} ({comprados.length})</h3>
                                <div className="check-list">
                                    {comprados.map((item) => renderFila(item, 1, true))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {tabActual === 'etapa2' && (
                opciones.responsables ? (
                    renderResponsables(`Marcá ítems como «${lista.nombre_etapa_1}» en la etapa anterior o agregá directo a «${lista.nombre_etapa_2}» lo que ya tenés en casa.`)
                ) : (
                    <div className="card">
                        <div className="stack">
                            {itemsEnCarga.length === 0 && (
                                <div className="empty">
                                    <strong>Todavía no hay ítems para cargar</strong>
                                    Marcá ítems como «{lista.nombre_etapa_1}» en «{vistaCompra}» o agregá directo a «{lista.nombre_etapa_2}» lo que ya tenés en casa.
                                </div>
                            )}

                            {itemsEnCarga.length > 0 && paraCargar.length === 0 && (
                                pendientesCompra.length > 0 ? (
                                    <div className="alert alert-info">
                                        Los ítems de «{lista.nombre_etapa_2}» están completos. Quedan {pendientesCompra.length} ítem(s) pendientes en «{vistaCompra}».
                                    </div>
                                ) : (
                                    <div className="alert alert-success">
                                        ¡Todo listo! No queda nada pendiente por cargar.
                                    </div>
                                )
                            )}

                            {paraCargar.length > 0 && (
                                <div>
                                    <h3 className="section-title">Para cargar ({paraCargar.length})</h3>
                                    <div className="check-list">
                                        {paraCargar.map((item) => renderFila(item, 2, false))}
                                    </div>
                                </div>
                            )}

                            {cargados.length > 0 && (
                                <div>
                                    <h3 className="section-title">{lista.nombre_etapa_2} ({cargados.length})</h3>
                                    <div className="check-list">
                                        {cargados.map((item) => renderFila(item, 2, true))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )
            )}
        </>
    )
}

export default memo(VistaLista)
