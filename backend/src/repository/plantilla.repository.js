import Plantilla from "../models/plantilla.model.js";

export async function crearPlantilla(datos) {
    return await Plantilla.create(datos);
}

export async function obtenerPlantillas(filtro = {}) {
    return await Plantilla
        .find(filtro)
        .sort({ fecha_creacion: -1 })
        .populate("fk_id_creador", "nombre email")
        .lean();
}

export async function obtenerPlantillaPorId(plantilla_id) {
    return await Plantilla.findById(plantilla_id);
}

export async function obtenerPlantillaPopuladaPorId(plantilla_id) {
    return await Plantilla
        .findById(plantilla_id)
        .populate("fk_id_creador", "nombre email")
        .lean();
}

export async function actualizarPlantillaPorId(plantilla_id, datos_actualizados) {
    return await Plantilla.findByIdAndUpdate(
        plantilla_id,
        datos_actualizados,
        { returnDocument: "after" }
    );
}

export async function eliminarPlantillaPorId(plantilla_id) {
    await Plantilla.findByIdAndDelete(plantilla_id);
}

export async function incrementarVecesClonada(plantilla_id) {
    return await Plantilla.findByIdAndUpdate(
        plantilla_id,
        { $inc: { veces_clonada: 1 } },
        { returnDocument: "after" }
    );
}

export async function guardarPlantilla(plantilla) {
    return await plantilla.save();
}
