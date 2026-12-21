import PersonaGrupo from "../models/personaGrupo.model.js";
import {
    elegirColorPaleta,
    esColorPaletaValido,
    normalizarColor
} from "../utils/colores.utils.js";

/* Completa y persiste colores faltantes (personas creadas antes de existir la paleta).
   Asigna colores distintos dentro del grupo y conserva los ya elegidos. */
async function completarColoresPersonas(personas) {
    const coloresUsados = personas
        .filter((persona) => esColorPaletaValido(persona.color))
        .map((persona) => normalizarColor(persona.color));

    const actualizaciones = [];

    for (const persona of personas) {
        if (esColorPaletaValido(persona.color)) {
            persona.color = normalizarColor(persona.color);
            continue;
        }

        const color = elegirColorPaleta(coloresUsados);
        persona.color = color;
        coloresUsados.push(color);

        actualizaciones.push({
            updateOne: {
                filter: { _id: persona._id },
                update: { $set: { color } }
            }
        });
    }

    if (actualizaciones.length > 0) {
        await PersonaGrupo.bulkWrite(actualizaciones);
    }

    return personas;
}

export async function crearPersona(datos) {
    let color = normalizarColor(datos.color);

    if (!esColorPaletaValido(color)) {
        const existentes = await PersonaGrupo.find({ fk_id_grupo: datos.fk_id_grupo }, "color");
        color = elegirColorPaleta(existentes.map((persona) => persona.color));
    }

    const persona = await PersonaGrupo.create({
        ...datos,
        color
    });

    return await obtenerPersonaPorId(persona._id);
}

export async function obtenerPersonasPorGrupo(grupo_id) {
    const personas = await PersonaGrupo
        .find({ fk_id_grupo: grupo_id })
        .sort({ fecha_creacion: 1 })
        .populate("fk_id_usuario", "nombre email")
        .lean();

    return await completarColoresPersonas(personas);
}

export async function obtenerPersonaPorId(persona_id) {
    return await PersonaGrupo
        .findById(persona_id)
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

export async function obtenerPersonaPorIdYGrupo(persona_id, grupo_id) {
    return await PersonaGrupo
        .findOne({ _id: persona_id, fk_id_grupo: grupo_id })
        .populate("fk_id_usuario", "nombre email")
        .lean();
}

/* Garantiza que una persona tenga un color valido, reutilizando la logica del grupo */
export async function asegurarColorPersona(persona) {
    if (!persona) return persona;

    if (esColorPaletaValido(persona.color)) {
        persona.color = normalizarColor(persona.color);
        return persona;
    }

    const personas = await obtenerPersonasPorGrupo(persona.fk_id_grupo);
    return personas.find((personaGrupo) => String(personaGrupo._id) === String(persona._id)) || persona;
}

export async function buscarPersonaPorGrupoYUsuario(grupo_id, usuario_id) {
    return await PersonaGrupo.findOne({
        fk_id_grupo: grupo_id,
        fk_id_usuario: usuario_id
    }).lean();
}

export async function buscarPersonaPorGrupoYEmail(grupo_id, email) {
    return await PersonaGrupo.findOne({
        fk_id_grupo: grupo_id,
        email: email
    }).lean();
}

/* Grupos en los que el usuario esta vinculado como persona */
export async function obtenerVinculosDeUsuario(usuario_id) {
    return await PersonaGrupo.find({ fk_id_usuario: usuario_id }, "fk_id_grupo").lean();
}

export async function actualizarPersonaPorId(persona_id, datos_actualizados) {
    await PersonaGrupo.findByIdAndUpdate(
        persona_id,
        datos_actualizados,
        { returnDocument: "after" }
    );

    return await obtenerPersonaPorId(persona_id);
}

export async function eliminarPersonaPorId(persona_id) {
    await PersonaGrupo.findByIdAndDelete(persona_id);
}

export async function eliminarPersonasPorGrupo(grupo_id) {
    await PersonaGrupo.deleteMany({ fk_id_grupo: grupo_id });
}
