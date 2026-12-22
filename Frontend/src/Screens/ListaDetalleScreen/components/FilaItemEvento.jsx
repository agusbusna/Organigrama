import { memo, useState } from 'react'
import ChecklistItem from '../../../components/ChecklistItem/ChecklistItem'
import PersonaPill from '../../../components/PersonaPill/PersonaPill'
import ResponsableSelector from '../../../components/ResponsableSelector/ResponsableSelector'
import { crearEdicionItem } from '../utils/listaDerivados'

function BadgesResponsables({
    item,
    responsablesCatalogo,
    ocupado,
    puedeEditar,
    nombreEtapa2,
    onToggleEvento,
    soloLectura = false
}) {
    if ((item.responsables || []).length === 0) {
        return (
            <div className="resp-badges">
                <span className="badge badge-neutral">Sin asignar</span>
            </div>
        )
    }

    return (
        <div className="resp-badges">
            {item.responsables.map((relacion, indice) => {
                const enCatalogo = responsablesCatalogo.find(
                    (responsable) => String(responsable._id) === String(relacion.id_responsable)
                )

                return (
                    <PersonaPill
                        key={relacion._id || relacion.id_responsable}
                        nombre={relacion.nombre}
                        color={relacion.color || enCatalogo?.color}
                        indice={indice}
                        activa={relacion.llevado}
                        disabled={soloLectura || ocupado || !puedeEditar}
                        title={
                            soloLectura
                                ? relacion.nombre
                                : !puedeEditar
                                    ? 'Tu permiso es solo para agregar ítems'
                                    : relacion.llevado
                                        ? `Desmarcar a ${relacion.nombre}`
                                        : `Marcar a ${relacion.nombre} como ${nombreEtapa2.toLowerCase()}`
                        }
                        onClick={soloLectura ? undefined : () => onToggleEvento(item, relacion)}
                        aria-pressed={soloLectura ? undefined : relacion.llevado}
                    >
                        {relacion.llevado ? '✓ ' : ''}{relacion.nombre}
                    </PersonaPill>
                )
            })}
        </div>
    )
}

function FilaItemEventoEnEdicion({
    item,
    nombreEtapa,
    puedeEditar,
    mostrarResponsables,
    responsablesCatalogo,
    onCancelar,
    onGuardar,
    onCrearResponsable,
    onCambiarColorResponsable
}) {
    const [edicionItem, setEdicionItem] = useState(() => crearEdicionItem(item))

    const editorExtra = mostrarResponsables ? (
        <div className="field field-full" style={{ marginTop: 10 }}>
            <label>Responsables (opcional)</label>
            <ResponsableSelector
                disponibles={responsablesCatalogo}
                seleccionados={edicionItem.responsables}
                onChange={(ids) => setEdicionItem((actual) => ({ ...actual, responsables: ids }))}
                onCrear={onCrearResponsable}
                onCambiarColor={onCambiarColorResponsable}
                disabled={!puedeEditar}
            />
        </div>
    ) : null

    return (
        <ChecklistItem
            item={item}
            marcado={false}
            etapa={2}
            nombreEtapa={nombreEtapa}
            puedeEditar
            editando
            edicionItem={edicionItem}
            onChangeEdicion={setEdicionItem}
            onGuardarEdicion={() => onGuardar(item, edicionItem)}
            onCancelarEdicion={onCancelar}
            editorExtra={editorExtra}
        />
    )
}

/* Fila unificada de item. Sirve para el checklist simple, para la etapa previa
   de carga, para la etapa final con responsables y para listas combinadas. */
function FilaItemEvento({
    item,
    etapa = 2,
    relacionActiva,
    nombreEtapa,
    nombreEtapa2,
    mostrarResponsables = true,
    mostrarDirecto = true,
    puedeEditar,
    ocupado,
    editando,
    responsablesCatalogo,
    onToggleDirecto,
    onToggleEvento,
    onAbrirEdicion,
    onCerrarEdicion,
    onGuardarEdicion,
    onEliminar,
    onCrearResponsable,
    onCambiarColorResponsable
}) {
    const nombreEtapaFinal = nombreEtapa2 || nombreEtapa || 'Listo'
    const responsablesItem = item.responsables || []
    const editandoActivo = puedeEditar && editando

    if (editandoActivo) {
        return (
            <FilaItemEventoEnEdicion
                item={item}
                nombreEtapa={etapa === 1 ? (nombreEtapa || nombreEtapaFinal) : nombreEtapaFinal}
                puedeEditar={puedeEditar}
                mostrarResponsables={mostrarResponsables}
                responsablesCatalogo={responsablesCatalogo}
                onCancelar={onCerrarEdicion}
                onGuardar={onGuardarEdicion}
                onCrearResponsable={onCrearResponsable}
                onCambiarColorResponsable={onCambiarColorResponsable}
            />
        )
    }

    if (etapa === 1) {
        const marcado = Boolean(item.etapa_1)

        return (
            <ChecklistItem
                item={item}
                marcado={marcado}
                etapa={1}
                nombreEtapa={nombreEtapa || nombreEtapaFinal}
                mostrarCantidad={Number(item.cantidad) !== 1}
                mostrarDirecto={mostrarDirecto}
                onToggle={() => onToggleDirecto(item, 1)}
                toggleDisabled={ocupado || !puedeEditar}
                toggleTitle={!puedeEditar ? 'Tu permiso es solo para agregar ítems' : undefined}
                puedeEditar={puedeEditar}
                editando={false}
                onEditar={() => onAbrirEdicion(item)}
                onEliminar={() => onEliminar(item)}
            >
                {mostrarResponsables && responsablesItem.length > 0 && (
                    <BadgesResponsables
                        item={item}
                        responsablesCatalogo={responsablesCatalogo}
                        ocupado={ocupado}
                        puedeEditar={puedeEditar}
                        nombreEtapa2={nombreEtapaFinal}
                        onToggleEvento={onToggleEvento}
                        soloLectura
                    />
                )}
            </ChecklistItem>
        )
    }

    const responsableUnico = mostrarResponsables && !relacionActiva && responsablesItem.length === 1
        ? responsablesItem[0]
        : null
    const relacionEfectiva = mostrarResponsables ? (relacionActiva || responsableUnico) : null
    const marcado = relacionEfectiva ? relacionEfectiva.llevado : Boolean(item.etapa_2)
    const checkBloqueadoSinRelacion = mostrarResponsables && !relacionActiva && responsablesItem.length > 1

    let toggleTitle

    if (!puedeEditar) {
        toggleTitle = 'Tu permiso es solo para agregar ítems'
    } else if (checkBloqueadoSinRelacion) {
        toggleTitle = 'Usá los botones de cada responsable para marcar este ítem'
    }

    function handleToggle() {
        if (relacionEfectiva) {
            onToggleEvento(item, relacionEfectiva)
        } else {
            onToggleDirecto(item, 2)
        }
    }

    return (
        <ChecklistItem
            item={item}
            marcado={marcado}
            etapa={2}
            nombreEtapa={nombreEtapaFinal}
            fecha={mostrarResponsables ? null : undefined}
            mostrarCantidad={Number(item.cantidad) !== 1}
            mostrarDirecto={mostrarDirecto}
            onToggle={handleToggle}
            toggleDisabled={ocupado || !puedeEditar || checkBloqueadoSinRelacion}
            toggleTitle={toggleTitle}
            puedeEditar={puedeEditar}
            editando={false}
            onEditar={() => onAbrirEdicion(item)}
            onEliminar={() => onEliminar(item)}
        >
            {mostrarResponsables && (
                <BadgesResponsables
                    item={item}
                    responsablesCatalogo={responsablesCatalogo}
                    ocupado={ocupado}
                    puedeEditar={puedeEditar}
                    nombreEtapa2={nombreEtapaFinal}
                    onToggleEvento={onToggleEvento}
                />
            )}
        </ChecklistItem>
    )
}

export default memo(FilaItemEvento)
