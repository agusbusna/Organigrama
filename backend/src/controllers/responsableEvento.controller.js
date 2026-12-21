import {
    actualizarColorResponsable,
    obtenerOCrearResponsable,
    obtenerResponsablePorId,
    obtenerResponsables
} from "../repository/responsableEvento.repository.js";
import ServerError from "../utils/serverError.utils.js";
import { validarNombreResponsable } from "../utils/evento.utils.js";
import { validarColorPaleta } from "../utils/colores.utils.js";
import { esObjectIdValido, validarStringRequerido } from "../utils/validations.utils.js";

function serializarResponsable(responsable) {
    return {
        _id: responsable._id,
        nombre: responsable.nombre,
        color: responsable.color
    };
}

class ResponsableEventoController {
    /* GET /api/responsables */
    async getAll(request, response) {
        let miResponsable = null;

        /* Garantiza que el usuario actual siempre aparezca como opcion elegible */
        const nombreActual = request.user?.name;
        if (validarStringRequerido(nombreActual)) {
            const { responsable } = await obtenerOCrearResponsable(nombreActual.trim());
            miResponsable = responsable;
        }

        const responsables = await obtenerResponsables();
        const serializados = responsables.map((r) => ({
            ...serializarResponsable(r),
            es_usuario_actual: Boolean(miResponsable && String(r._id) === String(miResponsable._id))
        }));

        /* Pone primero al usuario actual para seleccion rapida */
        serializados.sort((a, b) => Number(b.es_usuario_actual) - Number(a.es_usuario_actual));

        return response.status(200).json({
            ok: true,
            message: "Responsables obtenidos correctamente",
            data: {
                responsables: serializados
            }
        });
    }

    /* POST /api/responsables  body: { nombre }
       Si ya existe un responsable con el mismo nombre (sin distinguir mayusculas ni espacios),
       devuelve el existente sin crear un duplicado. */
    async create(request, response) {
        const { nombre } = request.body || {};

        if (!validarStringRequerido(nombre)) {
            throw new ServerError("El nombre del responsable es requerido", 400);
        }

        const nombreLimpio = validarNombreResponsable(nombre);
        const { responsable, creado } = await obtenerOCrearResponsable(nombreLimpio);

        return response.status(creado ? 201 : 200).json({
            ok: true,
            message: creado
                ? "Responsable creado correctamente"
                : "Ya existía un responsable con ese nombre; se reutilizó el existente",
            data: {
                responsable: serializarResponsable(responsable)
            }
        });
    }

    /* PATCH /api/responsables/:responsable_id  body: { color }
       Actualiza el color de la paleta asignado al responsable (global para todas las listas). */
    async updateColor(request, response) {
        const { responsable_id } = request.params;

        if (!esObjectIdValido(responsable_id)) {
            throw new ServerError("El id del responsable no es válido", 400);
        }

        const color = validarColorPaleta(request.body?.color);
        const existente = await obtenerResponsablePorId(responsable_id);

        if (!existente) {
            throw new ServerError("Responsable no encontrado", 404);
        }

        const responsable = await actualizarColorResponsable(responsable_id, color);

        return response.status(200).json({
            ok: true,
            message: "Color del responsable actualizado correctamente",
            data: {
                responsable: serializarResponsable(responsable)
            }
        });
    }
}

const responsableEventoController = new ResponsableEventoController();
export default responsableEventoController;
