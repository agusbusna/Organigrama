import GrupoCuentasClaras from "../models/grupoCuentasClaras.model.js";

export async function crearGrupo(datos) {
    return await GrupoCuentasClaras.create(datos);
}

/* Devuelve los grupos donde el usuario es creador o esta vinculado como persona */
export async function obtenerGruposDeUsuario(usuario_id, ids_grupos_como_integrante = []) {
    const condiciones = [{ fk_id_creador: usuario_id }];

    if (ids_grupos_como_integrante.length > 0) {
        condiciones.push({ _id: { $in: ids_grupos_como_integrante } });
    }

    return await GrupoCuentasClaras
        .find({ $or: condiciones })
        .sort({ fecha_creacion: -1 })
        .lean();
}

export async function obtenerGrupoPorId(grupo_id) {
    return await GrupoCuentasClaras.findById(grupo_id).lean();
}

export async function actualizarGrupoPorId(grupo_id, datos_actualizados) {
    return await GrupoCuentasClaras.findByIdAndUpdate(
        grupo_id,
        datos_actualizados,
        { returnDocument: "after" }
    );
}

export async function eliminarGrupoPorId(grupo_id) {
    await GrupoCuentasClaras.findByIdAndDelete(grupo_id);
}
