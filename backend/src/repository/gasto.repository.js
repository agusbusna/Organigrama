import Gasto from "../models/gasto.model.js";

const POPULATE_GASTO = [
    { path: "fk_id_pagador", select: "nombre email" },
    { path: "participantes.fk_id_persona", select: "nombre email" }
];

export async function crearGasto(datos) {
    return await Gasto.create(datos);
}

export async function obtenerGastosPorGrupo(grupo_id, filtro = {}) {
    return await Gasto
        .find({ fk_id_grupo: grupo_id, ...filtro })
        .sort({ fecha: -1, fecha_creacion: -1 })
        .populate(POPULATE_GASTO)
        .lean();
}

/* Gastos sin popular, ideales para calcular balances y estadisticas */
export async function obtenerGastosRawPorGrupo(grupo_id, filtro = {}) {
    return await Gasto
        .find({ fk_id_grupo: grupo_id, ...filtro })
        .sort({ fecha: 1, fecha_creacion: 1 })
        .lean();
}

export async function obtenerGastoPorId(gasto_id) {
    return await Gasto
        .findById(gasto_id)
        .populate(POPULATE_GASTO)
        .lean();
}

export async function obtenerGastoPorIdYGrupo(gasto_id, grupo_id) {
    return await Gasto
        .findOne({ _id: gasto_id, fk_id_grupo: grupo_id })
        .populate(POPULATE_GASTO)
        .lean();
}

export async function actualizarGastoPorId(gasto_id, datos_actualizados) {
    return await Gasto.findByIdAndUpdate(
        gasto_id,
        datos_actualizados,
        { returnDocument: "after" }
    );
}

export async function eliminarGastoPorId(gasto_id) {
    await Gasto.findByIdAndDelete(gasto_id);
}

export async function eliminarGastosPorGrupo(grupo_id) {
    await Gasto.deleteMany({ fk_id_grupo: grupo_id });
}

export async function contarGastosConPersona(grupo_id, persona_id) {
    return await Gasto.countDocuments({
        fk_id_grupo: grupo_id,
        $or: [
            { fk_id_pagador: persona_id },
            { "participantes.fk_id_persona": persona_id }
        ]
    });
}
