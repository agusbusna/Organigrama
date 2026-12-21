import ServerError from "./serverError.utils.js";
import { validarStringRequerido } from "./validations.utils.js";

/* Quita espacios sobrantes de los extremos y colapsa espacios internos */
export function limpiarNombreResponsable(nombre) {
    if (typeof nombre !== "string") return "";
    return nombre.trim().replace(/\s+/g, " ");
}

/* Clave para comparar responsables sin distinguir mayusculas ni espacios sobrantes */
export function normalizarClaveResponsable(nombre) {
    return limpiarNombreResponsable(nombre).toLowerCase();
}

export function validarNombreResponsable(nombre, campo = "nombre") {
    const limpio = limpiarNombreResponsable(nombre);

    if (!validarStringRequerido(limpio)) {
        throw new ServerError(`El campo ${campo} del responsable es requerido`, 400);
    }

    return limpio;
}

/* Interpreta un texto de alta rapida:
   - "Licuadora (agus)" -> { nombre: "Licuadora", responsables: ["agus"] }
   - "Sabanas (Agus, Sofi)" -> { nombre: "Sabanas", responsables: ["Agus", "Sofi"] }
   - "Carbon" -> { nombre: "Carbon", responsables: [] }
   Si hay parentesis al final con contenido, ese contenido se toma como lista de responsables
   separados por coma o punto y coma. */
export function parsearItemConResponsables(texto) {
    const original = typeof texto === "string" ? texto.trim() : "";
    const coincidencia = original.match(/^(.*?)\s*\(([^()]*)\)\s*$/);

    if (!coincidencia) {
        return { nombre: original, responsables: [] };
    }

    const nombre = coincidencia[1].trim();
    const contenido = coincidencia[2].trim();

    if (!nombre) {
        /* Caso "(agus)": no hay nombre de item, se deja el texto tal cual */
        return { nombre: original, responsables: [] };
    }

    const responsables = contenido
        .split(/[,;]/)
        .map((nombreResponsable) => limpiarNombreResponsable(nombreResponsable))
        .filter(Boolean);

    /* Deduplicar por clave conservando el primer nombre escrito */
    const vistos = new Set();
    const responsablesUnicos = [];

    for (const responsable of responsables) {
        const clave = normalizarClaveResponsable(responsable);
        if (!vistos.has(clave)) {
            vistos.add(clave);
            responsablesUnicos.push(responsable);
        }
    }

    return { nombre, responsables: responsablesUnicos };
}
