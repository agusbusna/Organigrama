/* Paleta compartida con el backend (backend/src/utils/colores.utils.js).
   Se usa para identificar personas en Cuentas Claras y responsables en listas de evento. */
export const PALETA_COLORES = [
    { valor: '#4f46e5', nombre: 'Índigo' },
    { valor: '#2563eb', nombre: 'Azul' },
    { valor: '#0e7490', nombre: 'Cian' },
    { valor: '#0f766e', nombre: 'Verde azulado' },
    { valor: '#15803d', nombre: 'Verde' },
    { valor: '#b45309', nombre: 'Ámbar' },
    { valor: '#c2410c', nombre: 'Naranja' },
    { valor: '#b91c1c', nombre: 'Rojo' },
    { valor: '#be185d', nombre: 'Rosa' },
    { valor: '#a21caf', nombre: 'Fucsia' },
    { valor: '#6d28d9', nombre: 'Violeta' },
    { valor: '#475569', nombre: 'Pizarra' }
]

export const VALORES_PALETA = PALETA_COLORES.map((color) => color.valor)

export function normalizarColor(color) {
    return typeof color === 'string' ? color.trim().toLowerCase() : ''
}

export function esColorPaleta(color) {
    return VALORES_PALETA.includes(normalizarColor(color))
}

export function colorSeguro(color, indice = 0) {
    const normalizado = normalizarColor(color)

    if (esColorPaleta(normalizado)) return normalizado

    const posicion = ((Math.trunc(Number(indice)) || 0) % VALORES_PALETA.length + VALORES_PALETA.length)
        % VALORES_PALETA.length
    return VALORES_PALETA[posicion]
}

export function nombreColor(color) {
    const normalizado = normalizarColor(color)
    const encontrado = PALETA_COLORES.find((opcion) => opcion.valor === normalizado)
    return encontrado ? encontrado.nombre : 'Color'
}

function hexARgb(hex) {
    const limpio = normalizarColor(hex).replace('#', '')
    return {
        r: parseInt(limpio.slice(0, 2), 16) || 71,
        g: parseInt(limpio.slice(2, 4), 16) || 85,
        b: parseInt(limpio.slice(4, 6), 16) || 105
    }
}

/* Variables CSS para las pildoras con el nombre de una persona/responsable */
export function estiloPill(color, indice = 0) {
    const hex = colorSeguro(color, indice)
    const { r, g, b } = hexARgb(hex)

    return {
        '--pill-color': hex,
        '--pill-bg': `rgba(${r}, ${g}, ${b}, 0.12)`,
        '--pill-bg-hover': `rgba(${r}, ${g}, ${b}, 0.2)`,
        '--pill-border': `rgba(${r}, ${g}, ${b}, 0.38)`
    }
}

/* Estilo para los circulos con la inicial (Cuentas Claras) */
export function estiloAvatar(color, indice = 0) {
    const hex = colorSeguro(color, indice)
    const { r, g, b } = hexARgb(hex)

    return {
        backgroundColor: `rgba(${r}, ${g}, ${b}, 0.16)`,
        color: hex,
        boxShadow: `inset 0 0 0 1px rgba(${r}, ${g}, ${b}, 0.3)`
    }
}
