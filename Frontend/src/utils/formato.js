/* Helpers de formato para mostrar montos, fechas y meses */

export const COLORES_GRAFICO = [
    '#4f46e5',
    '#0ea5e9',
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#8b5cf6',
    '#ec4899',
    '#14b8a6',
    '#f97316',
    '#64748b'
]

const NOMBRES_MES = [
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic'
]

export function formatearMoneda(monto, moneda = 'ARS') {
    const numero = Number(monto) || 0
    const codigo = (moneda || 'ARS').toUpperCase()

    try {
        return new Intl.NumberFormat('es-AR', {
            style: 'currency',
            currency: codigo,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(numero)
    } catch {
        return `$${numero.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }
}

/* Las fechas de gastos se guardan como fecha calendario (medianoche UTC),
   por eso se formatean con getters UTC para no perder un dia por la zona horaria */
export function formatearFecha(fecha) {
    if (!fecha) return ''

    const date = new Date(fecha)
    if (Number.isNaN(date.getTime())) return ''

    const dia = String(date.getUTCDate()).padStart(2, '0')
    const mes = String(date.getUTCMonth() + 1).padStart(2, '0')
    const anio = date.getUTCFullYear()

    return `${dia}/${mes}/${anio}`
}

export function formatearFechaHora(fecha) {
    if (!fecha) return ''

    const date = new Date(fecha)
    if (Number.isNaN(date.getTime())) return ''

    return date.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    })
}

/* Devuelve YYYY-MM-DD para inputs type="date" */
export function formatearFechaInput(fecha) {
    if (!fecha) return ''

    const date = new Date(fecha)
    if (Number.isNaN(date.getTime())) return ''

    return date.toISOString().slice(0, 10)
}

export function fechaHoyInput() {
    const ahora = new Date()
    const anio = ahora.getFullYear()
    const mes = String(ahora.getMonth() + 1).padStart(2, '0')
    const dia = String(ahora.getDate()).padStart(2, '0')

    return `${anio}-${mes}-${dia}`
}

/* "2026-12" -> "dic 2026" */
export function formatearMes(mes) {
    if (!mes || typeof mes !== 'string') return ''

    const [anio, numeroMes] = mes.split('-')
    const indice = Number(numeroMes) - 1

    if (indice < 0 || indice > 11) return mes

    return `${NOMBRES_MES[indice]} ${anio}`
}
