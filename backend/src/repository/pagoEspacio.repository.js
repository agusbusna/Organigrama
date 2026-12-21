import PagoEspacio from "../models/pagoEspacio.model.js";

const POPULATE_PAGO = [
    { path: "fk_id_pagador", select: "nombre color rol activo" },
    { path: "fk_id_receptor", select: "nombre color rol activo" },
    { path: "fk_id_registrado_por", select: "nombre color" }
];

export async function crearPagoEspacio(datos) {
    return await PagoEspacio.create(datos);
}

export async function obtenerPagosPorEspacio(espacio_id, filtro = {}) {
    return await PagoEspacio
        .find({ fk_id_espacio: espacio_id, ...filtro })
        .sort({ fecha: -1, fecha_creacion: -1 })
        .populate(POPULATE_PAGO)
        .lean();
}

export async function obtenerPagosRawPorEspacio(espacio_id, filtro = {}) {
    return await PagoEspacio
        .find({ fk_id_espacio: espacio_id, ...filtro })
        .sort({ fecha: 1, fecha_creacion: 1 })
        .lean();
}

export async function obtenerPagoEspacioPorId(pago_id) {
    return await PagoEspacio.findById(pago_id).populate(POPULATE_PAGO).lean();
}

export async function anularPagoEspacioPorId(pago_id, espacio_id) {
    return await PagoEspacio.findOneAndUpdate(
        { _id: pago_id, fk_id_espacio: espacio_id, anulado: false },
        { anulado: true, fecha_anulacion: new Date() },
        { returnDocument: "after" }
    ).populate(POPULATE_PAGO).lean();
}
