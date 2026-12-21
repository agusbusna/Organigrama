import ServerError from "./serverError.utils.js";

/* Paleta unica para identificar personas en Cuentas Claras y responsables en listas de evento.
   Son colores suficientemente separados entre si (primarios y complementarios) y con buen
   contraste sobre fondos claros para el texto de las pildoras. */
export const PALETA_COLORES = Object.freeze([
    "#4f46e5", // indigo
    "#2563eb", // azul
    "#0e7490", // cian
    "#0f766e", // verde azulado
    "#15803d", // verde
    "#b45309", // ambar
    "#c2410c", // naranja
    "#b91c1c", // rojo
    "#be185d", // rosa
    "#a21caf", // fucsia
    "#6d28d9", // violeta
    "#475569"  // pizarra
]);

export function normalizarColor(color) {
    return typeof color === "string" ? color.trim().toLowerCase() : "";
}

export function esColorPaletaValido(color) {
    return PALETA_COLORES.includes(normalizarColor(color));
}

/* Valida que el color pertenezca a la paleta.
   - opcional = true: undefined/null/"" devuelve null (para creaciones donde se asigna automaticamente).
   - opcional = false: esos casos lanzan error 400. */
export function validarColorPaleta(color, { opcional = false } = {}) {
    if (color === undefined || color === null || color === "") {
        if (opcional) return null;
        throw new ServerError("El color es requerido", 400);
    }

    if (typeof color !== "string") {
        throw new ServerError("El color debe ser texto", 400);
    }

    const normalizado = normalizarColor(color);

    if (!esColorPaletaValido(normalizado)) {
        throw new ServerError("El color debe pertenecer a la paleta de colores disponible", 400);
    }

    return normalizado;
}

/* Elige el color menos usado de la paleta. Si hay colores libres, devuelve el primero libre;
   cuando todos se usaron, reparte buscando el de menor uso para mantener variedad. */
export function elegirColorPaleta(coloresUsados = []) {
    const conteo = new Map(PALETA_COLORES.map((color) => [color, 0]));

    (coloresUsados || []).forEach((color) => {
        const normalizado = normalizarColor(color);
        if (conteo.has(normalizado)) {
            conteo.set(normalizado, conteo.get(normalizado) + 1);
        }
    });

    let mejorColor = PALETA_COLORES[0];
    let menorUso = Infinity;

    for (const color of PALETA_COLORES) {
        const usos = conteo.get(color);
        if (usos === 0) return color;
        if (usos < menorUso) {
            menorUso = usos;
            mejorColor = color;
        }
    }

    return mejorColor;
}

export function colorPorIndice(indice = 0) {
    const posicion = ((Math.trunc(Number(indice)) || 0) % PALETA_COLORES.length + PALETA_COLORES.length) % PALETA_COLORES.length;
    return PALETA_COLORES[posicion];
}

/* Devuelve un color de la paleta a partir de un valor guardado; si no es valido usa el indice. */
export function colorSeguro(color, indice = 0) {
    const normalizado = normalizarColor(color);
    return esColorPaletaValido(normalizado) ? normalizado : colorPorIndice(indice);
}
