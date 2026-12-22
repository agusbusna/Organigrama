/* Opciones canonicas de una lista/plantilla, con la misma compatibilidad legacy
   que resolverOpciones del backend. */
export function resolverOpcionesLista(lista) {
    const opciones = lista?.opciones

    if (opciones && typeof opciones === 'object' && !Array.isArray(opciones)) {
        const tieneCargar = typeof opciones.cargar === 'boolean'
        const tieneResponsables = typeof opciones.responsables === 'boolean'

        if (tieneCargar || tieneResponsables) {
            return {
                cargar: tieneCargar ? opciones.cargar : false,
                responsables: tieneResponsables ? opciones.responsables : false
            }
        }
    }

    const tieneUsarSegundaEtapa = typeof lista?.usar_segunda_etapa === 'boolean'
    const tieneUsarResponsables = typeof lista?.usar_responsables === 'boolean'

    if (tieneUsarSegundaEtapa || tieneUsarResponsables) {
        return {
            cargar: tieneUsarSegundaEtapa ? lista.usar_segunda_etapa : true,
            responsables: tieneUsarResponsables ? lista.usar_responsables : false
        }
    }

    if (lista?.tipo === 'evento') return { cargar: false, responsables: true }
    if (lista?.tipo === 'compra' || lista?.tipo === 'general') return { cargar: true, responsables: false }
    return { cargar: false, responsables: false }
}
