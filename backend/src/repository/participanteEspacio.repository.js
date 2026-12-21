import ParticipanteEspacio from "../models/participanteEspacio.model.js";
import {
    elegirColorPaleta,
    esColorPaletaValido,
    normalizarColor
} from "../utils/colores.utils.js";

export async function crearParticipante(datos) {
    let color = normalizarColor(datos.color);

    if (!esColorPaletaValido(color)) {
        const existentes = await ParticipanteEspacio.find(
            { fk_id_espacio: datos.fk_id_espacio, activo: true },
            "color"
        ).lean();
        color = elegirColorPaleta(existentes.map((p) => p.color));
    }

    const participante = await ParticipanteEspacio.create({
        ...datos,
        color
    });

    return await obtenerParticipantePorId(participante._id);
}

export async function obtenerParticipantePorId(participante_id) {
    return await ParticipanteEspacio
        .findById(participante_id)
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function obtenerParticipantePorIdYEspacio(participante_id, espacio_id, { incluirInactivos = false } = {}) {
    const filtro = { _id: participante_id, fk_id_espacio: espacio_id };
    if (!incluirInactivos) filtro.activo = true;

    return await ParticipanteEspacio
        .findOne(filtro)
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function obtenerParticipantesPorEspacio(espacio_id, { incluirInactivos = false } = {}) {
    const filtro = { fk_id_espacio: espacio_id };
    if (!incluirInactivos) filtro.activo = true;

    return await ParticipanteEspacio
        .find(filtro)
        .sort({ fecha_creacion: 1 })
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function buscarParticipantePorEspacioYUsuario(espacio_id, usuario_id) {
    return await ParticipanteEspacio
        .findOne({ fk_id_espacio: espacio_id, fk_id_usuario: usuario_id, activo: true })
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function buscarParticipantePorEspacioYEmail(espacio_id, email) {
    return await ParticipanteEspacio
        .findOne({ fk_id_espacio: espacio_id, email: String(email).trim().toLowerCase(), activo: true })
        .lean();
}

export async function obtenerParticipacionesDeUsuario(usuario_id) {
    return await ParticipanteEspacio
        .find({ fk_id_usuario: usuario_id, activo: true })
        .lean();
}

export async function contarOrganizadoresActivos(espacio_id) {
    return await ParticipanteEspacio.countDocuments({
        fk_id_espacio: espacio_id,
        rol: "organizador",
        activo: true
    });
}

export async function actualizarParticipantePorId(participante_id, datos) {
    await ParticipanteEspacio.findByIdAndUpdate(
        participante_id,
        datos,
        { returnDocument: "after" }
    );

    return await obtenerParticipantePorId(participante_id);
}

/* Vincula un usuario verificado a participaciones invitadas que coincidan por email,
   solo si el usuario todavia no esta vinculado en ese mismo Espacio. */
export async function vincularParticipacionesPorEmail(usuario_id, email) {
    const emailNorm = String(email || "").trim().toLowerCase();
    if (!emailNorm) return 0;

    const candidatas = await ParticipanteEspacio.find({
        email: emailNorm,
        fk_id_usuario: null,
        activo: true
    }).lean();

    let vinculadas = 0;

    for (const p of candidatas) {
        const yaExiste = await ParticipanteEspacio.findOne({
            fk_id_espacio: p.fk_id_espacio,
            fk_id_usuario: usuario_id,
            activo: true
        }).lean();

        if (!yaExiste) {
            await ParticipanteEspacio.updateOne(
                { _id: p._id, fk_id_usuario: null },
                { $set: { fk_id_usuario: usuario_id } }
            );
            vinculadas += 1;
        }
    }

    return vinculadas;
}

export async function eliminarParticipantesPorEspacio(espacio_id) {
    await ParticipanteEspacio.deleteMany({ fk_id_espacio: espacio_id });
}
