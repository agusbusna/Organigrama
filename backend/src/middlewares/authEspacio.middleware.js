import jwt from "jsonwebtoken";
import ENVIRONMENT from "../config/environment.config.js";
import ServerError from "../utils/serverError.utils.js";
import { obtenerInvitacionPorId } from "../repository/invitacionEspacio.repository.js";
import { obtenerParticipantePorIdYEspacio } from "../repository/participanteEspacio.repository.js";
import { esObjectIdValido } from "../utils/validations.utils.js";

const TIPO_TOKEN_SESION = "sesion";
const TIPO_TOKEN_INVITADO = "invitado";

/* Middleware que acepta:
   1. Token de sesion de usuario registrado (tipo: "sesion")
   2. Token de invitado acotado a un unico Espacio (tipo: "invitado")
   Para invitados verifica en DB que la invitacion siga activa (no revocada ni vencida)
   y que el participante exista y siga activo en ese Espacio. */
async function authEspacioMiddleware(request, response, next) {
    const authorization_header = request.headers.authorization;

    if (!authorization_header || !authorization_header.startsWith("Bearer ")) {
        return next(new ServerError("No hay credenciales de acceso", 401));
    }

    const access_token = authorization_header.slice(7).trim();

    if (!access_token) {
        return next(new ServerError("No hay credenciales de acceso", 401));
    }

    try {
        const datos = jwt.verify(access_token, ENVIRONMENT.JWT_SECRET_KEY);

        if (datos.tipo === TIPO_TOKEN_SESION) {
            request.user = datos;
            request.actor = {
                tipo: "usuario",
                usuario_id: String(datos.id),
                participante_id: null,
                espacio_id: null,
                nombre: datos.name || ""
            };
            return next();
        }

        if (datos.tipo === TIPO_TOKEN_INVITADO) {
            const { espacio_id, participante_id, invitacion_id } = datos;

            if (
                !esObjectIdValido(String(espacio_id ?? "")) ||
                !esObjectIdValido(String(participante_id ?? "")) ||
                !esObjectIdValido(String(invitacion_id ?? ""))
            ) {
                throw new ServerError("Token de invitado inválido", 401);
            }

            const invitacion = await obtenerInvitacionPorId(invitacion_id);

            if (!invitacion || String(invitacion.fk_id_espacio) !== String(espacio_id)) {
                throw new ServerError("El link de invitación no es válido", 401);
            }

            if (invitacion.revocada) {
                throw new ServerError("Este link de invitación fue revocado por el organizador", 401);
            }

            if (invitacion.fecha_expiracion && new Date(invitacion.fecha_expiracion) < new Date()) {
                throw new ServerError("Este link de invitación expiró", 401);
            }

            const participante = await obtenerParticipantePorIdYEspacio(participante_id, espacio_id);

            if (!participante || participante.activo === false) {
                throw new ServerError("Tu acceso como invitado a este espacio ya no está activo", 401);
            }

            /* Si la ruta tiene :espacio_id, un invitado no puede salir de su Espacio */
            if (request.params.espacio_id && String(request.params.espacio_id) !== String(espacio_id)) {
                throw new ServerError("Como invitado solo tenés acceso al espacio al que te invitaron", 403);
            }

            request.guest = {
                espacio_id: String(espacio_id),
                participante_id: String(participante_id),
                invitacion_id: String(invitacion_id),
                name: participante.nombre,
                rol: participante.rol
            };
            request.actor = {
                tipo: "invitado",
                usuario_id: null,
                participante_id: String(participante_id),
                espacio_id: String(espacio_id),
                invitacion_id: String(invitacion_id),
                nombre: participante.nombre
            };
            return next();
        }

        throw new ServerError("Token inválido", 401);
    } catch (error) {
        if (
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.TokenExpiredError ||
            error instanceof jwt.NotBeforeError
        ) {
            return next(new ServerError("Token inválido", 401));
        }

        return next(error);
    }
}

export default authEspacioMiddleware;
