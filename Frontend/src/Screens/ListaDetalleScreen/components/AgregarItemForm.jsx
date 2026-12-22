import { memo, useState } from 'react'
import ResponsableSelector from '../../../components/ResponsableSelector/ResponsableSelector'
import { ITEM_VACIO } from '../utils/listaDerivados'

function AgregarItemForm({
    opciones,
    onAgregarItem,
    responsablesCatalogo,
    onCrearResponsable,
    onCambiarColorResponsable
}) {
    const [nuevoItem, setNuevoItem] = useState(ITEM_VACIO)
    const [errorItem, setErrorItem] = useState('')
    const [agregarAbierto, setAgregarAbierto] = useState(true)

    async function handleAgregarItem(event) {
        event.preventDefault()
        setErrorItem('')

        const resultado = await onAgregarItem(nuevoItem)

        if (!resultado.ok) {
            setErrorItem(resultado.error)
            return
        }

        setNuevoItem(ITEM_VACIO)
        setErrorItem('')
    }

    const usaResponsables = Boolean(opciones?.responsables)
    const usaCarga = Boolean(opciones?.cargar)

    return (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={handleAgregarItem}>
            <h2 className="card-title" style={agregarAbierto ? undefined : { marginBottom: 0 }}>
                <button
                    type="button"
                    onClick={() => setAgregarAbierto((abierto) => !abierto)}
                    aria-expanded={agregarAbierto}
                    aria-controls="agregar-item-contenido"
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        width: '100%',
                        padding: 0,
                        border: 'none',
                        background: 'none',
                        font: 'inherit',
                        color: 'inherit',
                        cursor: 'pointer'
                    }}
                >
                    Agregar ítem
                    <span aria-hidden="true">{agregarAbierto ? '▲' : '▼'}</span>
                </button>
            </h2>

            <div id="agregar-item-contenido" hidden={!agregarAbierto}>
                <div className="form-grid">
                    <div className="field">
                        <label htmlFor="item-nombre">{usaResponsables ? 'Ítem' : 'Nombre'}</label>
                        <input
                            className="input"
                            id="item-nombre"
                            placeholder={usaResponsables ? 'Ej: Sábanas (pepe)' : 'Ej: Leche'}
                            value={nuevoItem.nombre}
                            onChange={(event) => setNuevoItem({ ...nuevoItem, nombre: event.target.value })}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="item-cantidad">Cantidad</label>
                        <input
                            className="input"
                            id="item-cantidad"
                            type="number"
                            min="0.01"
                            step="any"
                            value={nuevoItem.cantidad}
                            onChange={(event) => setNuevoItem({ ...nuevoItem, cantidad: event.target.value })}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="item-notas">Notas (opcional)</label>
                        <input
                            className="input"
                            id="item-notas"
                            value={nuevoItem.notas}
                            onChange={(event) => setNuevoItem({ ...nuevoItem, notas: event.target.value })}
                        />
                    </div>
                    {usaCarga && (
                        <div className="field field-full">
                            <label className="check-option" htmlFor="item-directo-cargar">
                                <input
                                    id="item-directo-cargar"
                                    type="checkbox"
                                    checked={nuevoItem.directoACargar}
                                    onChange={(event) => setNuevoItem({ ...nuevoItem, directoACargar: event.target.checked })}
                                />
                                Agregar directo para «Cargar»
                            </label>
                        </div>
                    )}
                    {usaResponsables && (
                        <div className="field field-full">
                            <label>Responsables (opcional)</label>
                            <ResponsableSelector
                                disponibles={responsablesCatalogo}
                                seleccionados={nuevoItem.responsables}
                                onChange={(ids) => setNuevoItem((actual) => ({ ...actual, responsables: ids }))}
                                onCrear={onCrearResponsable}
                                onCambiarColor={onCambiarColorResponsable}
                            />
                        </div>
                    )}
                    <div className="field">
                        <button type="submit" className="btn btn-primary">
                            {usaCarga && nuevoItem.directoACargar ? '+ Agregar a Cargar' : '+ Agregar ítem'}
                        </button>
                    </div>
                </div>
                {errorItem && <div className="alert alert-error mt-8">{errorItem}</div>}
            </div>
        </form>
    )
}

export default memo(AgregarItemForm)
