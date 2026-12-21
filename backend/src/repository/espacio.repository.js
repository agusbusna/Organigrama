import Espacio from "../models/espacio.model.js";

export async function crearEspacio(datos) {
    return await Espacio.create(datos);
}

export async function obtenerEspacioPorId(espacio_id) {
    return await Espacio.findById(espacio_id).lean();
}

export async function obtenerEspaciosPorIds(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return [];
    return await Espacio
        .find({ _id: { $in: ids } })
        .sort({ fecha_actualizacion: -1, fecha_creacion: -1 })
        .lean();
}

export async function actualizarEspacioPorId(espacio_id, datos) {
    return await Espacio.findByIdAndUpdate(
        espacio_id,
        datos,
        { returnDocument: "after" }
    ).lean();
}

export async function eliminarEspacioPorId(espacio_id) {
    await Espacio.findByIdAndDelete(espacio_id);
}
