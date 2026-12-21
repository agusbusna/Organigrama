import InvitacionEspacio from "../models/invitacionEspacio.model.js";

export async function crearInvitacion(datos) {
    return await InvitacionEspacio.create(datos);
}

export async function buscarInvitacionPorHash(token_hash) {
    return await InvitacionEspacio.findOne({ token_hash }).lean();
}

export async function obtenerInvitacionPorId(invitacion_id) {
    return await InvitacionEspacio.findById(invitacion_id).lean();
}

export async function obtenerInvitacionesPorEspacio(espacio_id) {
    return await InvitacionEspacio
        .find({ fk_id_espacio: espacio_id })
        .sort({ fecha_creacion: -1 })
        .select("-token_hash")
        .populate("fk_id_creador", "nombre email")
        .lean();
}

export async function revocarInvitacionPorId(invitacion_id, espacio_id) {
    return await InvitacionEspacio.findOneAndUpdate(
        { _id: invitacion_id, fk_id_espacio: espacio_id },
        { revocada: true, fecha_revocacion: new Date() },
        { returnDocument: "after" }
    ).select("-token_hash").lean();
}

export async function incrementarUsosInvitacion(invitacion_id) {
    await InvitacionEspacio.updateOne({ _id: invitacion_id }, { $inc: { usos: 1 } });
}

export async function eliminarInvitacionesPorEspacio(espacio_id) {
    await InvitacionEspacio.deleteMany({ fk_id_espacio: espacio_id });
}
