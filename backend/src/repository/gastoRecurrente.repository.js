import GastoRecurrente from "../models/gastoRecurrente.model.js";

export async function crearRecurrente(datos) {
    return await GastoRecurrente.create(datos);
}

export async function obtenerRecurrentesPorEspacio(espacio_id) {
    return await GastoRecurrente
        .find({ fk_id_espacio: espacio_id, activo: true })
        .sort({ fecha_creacion: 1 })
        .populate("fk_id_pagador_default", "nombre color")
        .populate("participantes.fk_id_participante", "nombre color")
        .lean();
}

export async function obtenerRecurrentePorIdYEspacio(recurrente_id, espacio_id) {
    return await GastoRecurrente
        .findOne({ _id: recurrente_id, fk_id_espacio: espacio_id, activo: true })
        .lean();
}

export async function actualizarRecurrentePorId(recurrente_id, datos) {
    return await GastoRecurrente
        .findByIdAndUpdate(recurrente_id, datos, { returnDocument: "after" })
        .populate("fk_id_pagador_default", "nombre color")
        .populate("participantes.fk_id_participante", "nombre color")
        .lean();
}
