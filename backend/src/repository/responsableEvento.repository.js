import ResponsableEvento from "../models/responsableEvento.model.js";
import { limpiarNombreResponsable, normalizarClaveResponsable } from "../utils/evento.utils.js";
import {
    elegirColorPaleta,
    esColorPaletaValido,
    normalizarColor
} from "../utils/colores.utils.js";

/* Si un responsable existente no tiene color (creado antes de la paleta), le asigna
   el color menos usado entre los demas y lo persiste. */
async function asegurarColorResponsable(responsable) {
    if (!responsable) return responsable;

    if (esColorPaletaValido(responsable.color)) {
        responsable.color = normalizarColor(responsable.color);
        return responsable;
    }

    const otros = await ResponsableEvento.find({ _id: { $ne: responsable._id } }, "color");
    const color = elegirColorPaleta(otros.map((registro) => registro.color));

    responsable.color = color;
    await ResponsableEvento.updateOne({ _id: responsable._id }, { $set: { color } });

    return responsable;
}

export async function obtenerResponsables() {
    const responsables = await ResponsableEvento.find().sort({ nombre: 1 }).lean();
    const coloresUsados = responsables
        .filter((responsable) => esColorPaletaValido(responsable.color))
        .map((responsable) => normalizarColor(responsable.color));
    const actualizaciones = [];

    for (const responsable of responsables) {
        if (esColorPaletaValido(responsable.color)) {
            responsable.color = normalizarColor(responsable.color);
            continue;
        }

        const color = elegirColorPaleta(coloresUsados);
        responsable.color = color;
        coloresUsados.push(color);

        actualizaciones.push({
            updateOne: {
                filter: { _id: responsable._id },
                update: { $set: { color } }
            }
        });
    }

    if (actualizaciones.length > 0) {
        await ResponsableEvento.bulkWrite(actualizaciones);
    }

    return responsables;
}

export async function obtenerResponsablePorId(responsable_id) {
    const responsable = await ResponsableEvento.findById(responsable_id).lean();
    return await asegurarColorResponsable(responsable);
}

export async function obtenerResponsablePorClave(clave) {
    const responsable = await ResponsableEvento.findOne({ nombre_normalizado: clave }).lean();
    return await asegurarColorResponsable(responsable);
}

export async function actualizarColorResponsable(responsable_id, color) {
    const responsable = await ResponsableEvento.findByIdAndUpdate(
        responsable_id,
        { color: normalizarColor(color) },
        { returnDocument: "after" }
    );

    return responsable;
}

/* Devuelve { responsable, creado }.
   Si ya existe uno con el mismo nombre normalizado, lo reutiliza. */
export async function obtenerOCrearResponsable(nombre) {
    const nombreLimpio = limpiarNombreResponsable(nombre);
    const clave = normalizarClaveResponsable(nombreLimpio);

    const existente = await ResponsableEvento.findOne({ nombre_normalizado: clave }).lean();

    if (existente) {
        return { responsable: await asegurarColorResponsable(existente), creado: false };
    }

    const existentes = await ResponsableEvento.find({}, "color");
    const color = elegirColorPaleta(existentes.map((responsable) => responsable.color));

    try {
        const creado = await ResponsableEvento.create({
            nombre: nombreLimpio,
            nombre_normalizado: clave,
            color
        });
        return { responsable: creado, creado: true };
    } catch (error) {
        /* Otro pedido pudo crear el mismo responsable al mismo tiempo */
        if (error?.code === 11000) {
            const otro = await ResponsableEvento.findOne({ nombre_normalizado: clave }).lean();
            if (otro) {
                return { responsable: await asegurarColorResponsable(otro), creado: false };
            }
        }
        throw error;
    }
}
