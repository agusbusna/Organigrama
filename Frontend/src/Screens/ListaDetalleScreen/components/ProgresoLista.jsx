import InfoTooltip from '../../../components/InfoTooltip/InfoTooltip'

export default function ProgresoLista({
    lista,
    opciones,
    resumen,
    itemsCompra,
    comprados,
    itemsEnCarga,
    cargados,
    porcentajeComprar,
    porcentajeCarga
}) {
    const usaCarga = Boolean(opciones?.cargar)
    const usaResponsables = Boolean(opciones?.responsables)

    return (
        <div className="card mb-12" style={{ marginBottom: 16 }}>
            {usaCarga ? (
                <div className="grid grid-2">
                    <div className="progress-group">
                        <div className="progress-label">
                            <span>{lista.nombre_etapa_1}</span>
                            <span>{comprados.length}/{itemsCompra.length}</span>
                        </div>
                        <div className="progress">
                            <div className="progress-bar success" style={{ width: `${porcentajeComprar}%` }}></div>
                        </div>
                    </div>
                    <div className="progress-group">
                        <div className="progress-label">
                            <span>{lista.nombre_etapa_2}</span>
                            {usaResponsables && (
                                <InfoTooltip etiqueta="Cómo se completa cada ítem">
                                    <p className="small muted">
                                        En la etapa final, cada ítem con responsables se completa cuando todos lo marcan.
                                        Los ítems sin responsable se marcan directamente.
                                    </p>
                                </InfoTooltip>
                            )}
                            <span>{cargados.length}/{itemsEnCarga.length}</span>
                        </div>
                        <div className="progress">
                            <div className="progress-bar" style={{ width: `${porcentajeCarga}%` }}></div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="progress-group">
                    <div className="progress-label">
                        <span>{lista.nombre_etapa_2} · checklist</span>
                        {usaResponsables && (
                            <InfoTooltip etiqueta="Cómo se completa cada ítem">
                                <p className="small muted">
                                    El ítem se considera completo cuando todos sus responsables lo marcan.
                                    Los ítems sin responsable se marcan directamente.
                                </p>
                            </InfoTooltip>
                        )}
                        <span>{resumen.etapa_2_completos}/{resumen.total_items}</span>
                    </div>
                    <div className="progress">
                        <div className="progress-bar" style={{ width: `${resumen.porcentaje_etapa_2}%` }}></div>
                    </div>
                </div>
            )}
        </div>
    )
}
