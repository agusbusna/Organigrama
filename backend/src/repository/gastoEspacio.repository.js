import GastoEspacio from "../models/gastoEspacio.model.js";

const POPULATE_GASTO = [
    { path: "fk_id_pagador", select: "nombre color rol activo" },
    { path: "participantes.fk_id_participante", select: "nombre color rol activo" }
];

export async function crearGastoEspacio(datos) {
    return await GastoEspacio.create(datos);
}

export async function obtenerGastosPorEspacio(espacio_id, filtro = {}) {
    return await GastoEspacio
        .find({ fk_id_espacio: espacio_id, ...filtro })
        .sort({ fecha: -1, fecha_creacion: -1 })
        .populate(POPULATE_GASTO)
        .lean();
}

export async function obtenerGastosRawPorEspacio(espacio_id, filtro = {}) {
    return await GastoEspacio
        .find({ fk_id_espacio: espacio_id, ...filtro })
        .sort({ fecha: 1, fecha_creacion: 1 })
        .lean();
}

export async function obtenerGastoEspacioPorId(gasto_id) {
    return await GastoEspacio.findById(gasto_id).populate(POPULATE_GASTO).lean();
}

export async function obtenerGastoEspacioPorIdYEspacio(gasto_id, espacio_id) {
    return await GastoEspacio
        .findOne({ _id: gasto_id, fk_id_espacio: espacio_id })
        .populate(POPULATE_GASTO)
        .lean();
}

export async function actualizarGastoEspacioPorId(gasto_id, datos) {
    return await GastoEspacio.findByIdAndUpdate(
        gasto_id,
        datos,
        { returnDocument: "after" }
    ).populate(POPULATE_GASTO).lean();
}

export async function eliminarGastoEspacioPorId(gasto_id) {
    await GastoEspacio.findByIdAndDelete(gasto_id);
}
