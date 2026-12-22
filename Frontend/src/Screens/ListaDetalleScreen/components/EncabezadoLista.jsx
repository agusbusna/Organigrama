import InfoTooltip from '../../../components/InfoTooltip/InfoTooltip'

export default function EncabezadoLista({
    lista,
    opciones,
    esCreador,
    puedeEditar,
    rol,
    compartidos,
    creador,
    resumen,
    hayMarcasLista,
    cargados,
    guardandoPlantilla,
    mostrarCompartir,
    onToggleCompartir,
    onAbrirEdicionLista,
    onReiniciar,
    onCargarDeNuevo,
    onGuardarComoPlantilla
}) {
    const usaCarga = Boolean(opciones?.cargar)
    const usaResponsables = Boolean(opciones?.responsables)
    const etiquetaTipo = usaCarga && usaResponsables
        ? 'Lista con carga y responsables'
        : usaCarga
            ? 'Lista con etapa de carga'
            : usaResponsables
                ? 'Lista con responsables'
                : 'Checklist simple'
    const claseBadge = usaResponsables ? 'badge-evento' : usaCarga ? 'badge-primary' : 'badge-info'
    const tituloReiniciar = usaResponsables
        ? 'Desmarca todos los ítems y el llevado de cada responsable'
        : usaCarga
            ? 'Desmarca todo y conserva los ítems y las cantidades'
            : 'Desmarca todos los ítems y conserva las cantidades'

    return (
        <div className="page-header">
            <div>
                <div className="row" style={{ gap: 6, marginBottom: 6 }}>
                    <span className={`badge ${claseBadge}`}>
                        {etiquetaTipo}
                    </span>
                    {!esCreador && <span className="badge badge-warning">Compartida conmigo</span>}
                    {!esCreador && (
                        <span className={`badge ${rol === 'editar' ? 'badge-success' : 'badge-neutral'}`}>
                            {rol === 'editar' ? 'Permiso: puede editar' : 'Permiso: solo agregar'}
                        </span>
                    )}
                    {esCreador && compartidos.length > 0 && (
                        <span className="badge badge-info">Compartida con {compartidos.length} persona(s)</span>
                    )}
                    {resumen.completada && <span className="badge badge-success">Completada</span>}
                    {lista.fk_id_plantilla_origen && <span className="badge badge-neutral">Creada desde plantilla</span>}
                </div>
                <div className="title-with-info">
                    <h1 className="page-title">{lista.titulo}</h1>
                    {lista.descripcion && (
                        <InfoTooltip etiqueta="Descripción de la lista">
                            {lista.descripcion}
                        </InfoTooltip>
                    )}
                </div>
                {!esCreador && (
                    <p className="small muted" style={{ margin: '4px 0 0' }}>
                        Creada por <span className="strong">{creador?.nombre || 'otro usuario'}</span>
                        {creador?.email ? ` (${creador.email})` : ''}
                    </p>
                )}
            </div>

            <div className="row">
                {esCreador && (
                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={onToggleCompartir}
                    >
                        {mostrarCompartir ? 'Ocultar compartir' : `Compartir${compartidos.length ? ` (${compartidos.length})` : ''}`}
                    </button>
                )}
                {puedeEditar && (
                    <button type="button" className="btn btn-secondary" onClick={onAbrirEdicionLista}>
                        Editar lista
                    </button>
                )}
                {puedeEditar && (
                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={onReiniciar}
                        disabled={!hayMarcasLista}
                        title={tituloReiniciar}
                    >
                        {usaResponsables ? 'Reiniciar checks' : 'Reutilizar'}
                    </button>
                )}
                {usaCarga && puedeEditar && (
                    <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={onCargarDeNuevo}
                        disabled={cargados.length === 0}
                        title={`Desmarca solo «${lista.nombre_etapa_2}» para volver a controlar la carga`}
                    >
                        Cargar de nuevo
                    </button>
                )}
                {esCreador && (
                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={onGuardarComoPlantilla}
                        disabled={guardandoPlantilla}
                    >
                        {guardandoPlantilla ? 'Guardando...' : 'Guardar como plantilla'}
                    </button>
                )}
            </div>
        </div>
    )
}
