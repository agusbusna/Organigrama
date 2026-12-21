import jwt from "jsonwebtoken";
import ENVIRONMENT from "../config/environment.config.js";
import ServerError from "./serverError.utils.js";
import { validarObjectIdEspacio } from "./espacios.utils.js";
import { obtenerEspacioPorId } from "../repository/espacio.repository.js";
import {
    buscarParticipantePorEspacioYUsuario,
    obtenerParticipantePorIdYEspacio
} from "../repository/participanteEspacio.repository.js";

export const TIPO_TOKEN_INVITADO = "invitado";
const EXPIRACION_TOKEN_INVITADO = "30d";

export function firmarTokenInvitado({ espacio_id, participante_id, invitacion_id, nombre }) {
    return jwt.sign(
        {
            tipo: TIPO_TOKEN_INVITADO,
            espacio_id: String(espacio_id),
            participante_id: String(participante_id),
            invitacion_id: String(invitacion_id),
            name: nombre
        },
        ENVIRONMENT.JWT_SECRET_KEY,
        { expiresIn: EXPIRACION_TOKEN_INVITADO }
    );
}

/* Verifica existencia del Espacio y permisos del actor (usuario registrado o invitado).
   - soloOrganizador: exige rol === "organizador" (o ser creador del espacio).
   - Invitados solo pueden acceder al espacio_id embebido en su token. */
export async function obtenerEspacioConAcceso(espacio_id, actor, { soloOrganizador = false } = {}) {
    validarObjectIdEspacio(espacio_id);

    if (!actor) {
        throw new ServerError("No hay credenciales de acceso", 401);
    }

    const espacio = await obtenerEspacioPorId(espacio_id);

    if (!espacio) {
        throw new ServerError("Espacio no encontrado", 404);
    }

    let participante = null;

    if (actor.tipo === "invitado") {
        if (String(actor.espacio_id) !== String(espacio._id)) {
            throw new ServerError("Como invitado solo tenés acceso al espacio al que te invitaron", 403);
        }

        participante = await obtenerParticipantePorIdYEspacio(actor.participante_id, espacio._id);

        if (!participante || participante.activo === false) {
            throw new ServerError("No tenés acceso a este espacio", 403);
        }
    } else {
        participante = await buscarParticipantePorEspacioYUsuario(espacio._id, actor.usuario_id);

        if (!participante) {
            throw new ServerError("No tenés permiso para acceder a este espacio", 403);
        }
    }

    const esOrganizador = participante.rol === "organizador";

    if (soloOrganizador && !esOrganizador) {
        throw new ServerError("Solo un organizador puede realizar esta acción", 403);
    }

    return { espacio, participante, esOrganizador };
}
