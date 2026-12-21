import SugerenciaPlantilla from "../models/sugerenciaPlantilla.model.js";

export async function crearSugerencia(datos) {
    const sugerencia = await SugerenciaPlantilla.create(datos);
    return await obtenerSugerenciaPorId(sugerencia._id);
}

export async function obtenerSugerenciasPorPlantilla(plantilla_id, filtro = {}) {
    return await SugerenciaPlantilla
        .find({ fk_id_plantilla: plantilla_id, ...filtro })
        .sort({ fecha_creacion: -1 })
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function obtenerSugerenciaPorId(sugerencia_id) {
    return await SugerenciaPlantilla
        .findById(sugerencia_id)
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function obtenerSugerenciaPorIdYPlantilla(sugerencia_id, plantilla_id) {
    const sugerencia = await SugerenciaPlantilla
        .findOne({ _id: sugerencia_id, fk_id_plantilla: plantilla_id })
        .populate("fk_id_usuario", "nombre email")
        .lean();

    return sugerencia;
}

export async function actualizarSugerenciaPorId(sugerencia_id, datos_actualizados) {
    return await SugerenciaPlantilla
        .findByIdAndUpdate(
            sugerencia_id,
            datos_actualizados,
            { returnDocument: "after" }
        )
        .populate("fk_id_usuario", "nombre email");
}

export async function eliminarSugerenciaPorId(sugerencia_id) {
    await SugerenciaPlantilla.findByIdAndDelete(sugerencia_id);
}

export async function eliminarSugerenciasPorPlantilla(plantilla_id) {
    await SugerenciaPlantilla.deleteMany({ fk_id_plantilla: plantilla_id });
}
