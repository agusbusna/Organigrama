export const TIPOS_ESPACIO = [
    { valor: 'viaje', etiqueta: 'Viaje', badge: 'badge-primary' },
    { valor: 'evento', etiqueta: 'Evento', badge: 'badge-evento' },
    { valor: 'convivencia', etiqueta: 'Convivencia', badge: 'badge-success' },
    { valor: 'compra', etiqueta: 'Compra', badge: 'badge-warning' },
    { valor: 'otro', etiqueta: 'Otro', badge: 'badge-neutral' }
]

export function infoTipoEspacio(tipo) {
    return TIPOS_ESPACIO.find((t) => t.valor === tipo) || TIPOS_ESPACIO[TIPOS_ESPACIO.length - 1]
}

export function formatearCentavos(centavos, moneda = 'ARS') {
    const entero = Number(centavos) || 0
    const pesos = entero / 100
    const codigo = (moneda || 'ARS').toUpperCase()

    try {
        return new Intl.NumberFormat('es-AR', {
            style: 'currency',
            currency: codigo,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(pesos)
    } catch {
        return `${codigo} ${pesos.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }
}

export function formatearSaldoCentavos(centavos, moneda = 'ARS') {
    const entero = Number(centavos) || 0
    const prefijo = entero > 0 ? '+' : ''
    return `${prefijo}${formatearCentavos(entero, moneda)}`
}
