import {
    actualizarGrupoPorId,
    crearGrupo,
    eliminarGrupoPorId,
    obtenerGruposDeUsuario
} from "../repository/grupoCuentasClaras.repository.js";
import {
    actualizarPersonaPorId,
    asegurarColorPersona,
    buscarPersonaPorGrupoYEmail,
    buscarPersonaPorGrupoYUsuario,
    crearPersona,
    eliminarPersonaPorId,
    eliminarPersonasPorGrupo,
    obtenerPersonaPorIdYGrupo,
    obtenerPersonasPorGrupo,
    obtenerVinculosDeUsuario
} from "../repository/personaGrupo.repository.js";
import {
    contarGastosConPersona,
    eliminarGastosPorGrupo,
    obtenerGastosRawPorGrupo
} from "../repository/gasto.repository.js";
import { buscarUsuarioPorEmailInsensible, buscarUsuarioPorId } from "../repository/user.repository.js";
import ServerError from "../utils/serverError.utils.js";
import {
    esObjectIdValido,
    redondear2,
    validarEmail,
    validarStringRequerido
} from "../utils/validations.utils.js";
import { obtenerGrupoConAcceso } from "../utils/cuentasClaras.utils.js";
import { validarColorPaleta } from "../utils/colores.utils.js";

function serializarGrupo(grupo) {
    return typeof grupo.toObject === "function" ? grupo.toObject() : grupo;
}

function totalGastadoEnCentavos(gastos) {
    return gastos.reduce((acumulado, gasto) => acumulado + Math.round(gasto.monto * 100), 0);
}

function idDeUsuarioDePersona(persona) {
    return persona.fk_id_usuario?._id ?? persona.fk_id_usuario ?? null;
}

class GrupoCuentasClarasController {
    /* ---------- Grupos ---------- */

    async create(request, response) {
        const { nombre, descripcion, moneda } = request.body;

        if (!validarStringRequerido(nombre)) {
            throw new ServerError("El campo nombre es requerido", 400);
        }

        if (descripcion !== undefined && typeof descripcion !== "string") {
            throw new ServerError("El campo descripcion debe ser texto", 400);
        }

        if (moneda !== undefined && (!validarStringRequerido(moneda) || moneda.trim().length > 10)) {
            throw new ServerError("La moneda debe ser un texto de hasta 10 caracteres (ej: ARS, USD)", 400);
        }

        const usuario = await buscarUsuarioPorId(request.user.id);

        const grupo = await crearGrupo({
            nombre: nombre.trim(),
            descripcion: typeof descripcion === "string" ? descripcion.trim() : "",
            moneda: moneda !== undefined ? moneda.trim().toUpperCase() : "ARS",
            fk_id_creador: request.user.id
        });

        /* El creador se agrega automaticamente como primera persona del grupo */
        const personaCreador = await crearPersona({
            fk_id_grupo: grupo._id,
            nombre: usuario?.nombre || request.user.name || "Yo",
            email: usuario?.email || request.user.email || "",
            fk_id_usuario: request.user.id
        });

        return response.status(201).json({
            ok: true,
            message: "Grupo creado correctamente",
            data: {
                grupo: {
                    ...serializarGrupo(grupo),
                    rol: "creador"
                },
                personas: [personaCreador]
            }
        });
    }

    async getAll(request, response) {
        const vinculos = await obtenerVinculosDeUsuario(request.user.id);
        const idsComoIntegrante = vinculos.map((vinculo) => vinculo.fk_id_grupo);
        const grupos = await obtenerGruposDeUsuario(request.user.id, idsComoIntegrante);
        const gruposConResumen = [];

        for (const grupo of grupos) {
            const personas = await obtenerPersonasPorGrupo(grupo._id);
            const gastos = await obtenerGastosRawPorGrupo(grupo._id);

            gruposConResumen.push({
                ...serializarGrupo(grupo),
                rol: String(grupo.fk_id_creador) === String(request.user.id) ? "creador" : "integrante",
                cantidad_personas: personas.length,
                cantidad_gastos: gastos.length,
                total_gastado: totalGastadoEnCentavos(gastos) / 100
            });
        }

        return response.status(200).json({
            ok: true,
            message: "Grupos obtenidos correctamente",
            data: {
                grupos: gruposConResumen
            }
        });
    }

    async getById(request, response) {
        const { grupo, esCreador, personaVinculada } = await obtenerGrupoConAcceso(
            request.params.grupo_id,
            request.user.id
        );

        const personas = await obtenerPersonasPorGrupo(grupo._id);
        const gastos = await obtenerGastosRawPorGrupo(grupo._id);

        return response.status(200).json({
            ok: true,
            message: "Grupo obtenido correctamente",
            data: {
                grupo: {
                    ...serializarGrupo(grupo),
                    rol: esCreador ? "creador" : "integrante",
                    persona_id: personaVinculada?._id ?? null
                },
                personas,
                resumen: {
                    cantidad_personas: personas.length,
                    cantidad_gastos: gastos.length,
                    total_gastado: totalGastadoEnCentavos(gastos) / 100
                }
            }
        });
    }

    async update(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(
            request.params.grupo_id,
            request.user.id,
            { soloCreador: true }
        );

        const { nombre, descripcion, moneda } = request.body;
        const datos = {};

        if (nombre !== undefined) {
            if (!validarStringRequerido(nombre)) {
                throw new ServerError("El campo nombre no puede estar vacío", 400);
            }
            datos.nombre = nombre.trim();
        }

        if (descripcion !== undefined) {
            if (typeof descripcion !== "string") {
                throw new ServerError("El campo descripcion debe ser texto", 400);
            }
            datos.descripcion = descripcion.trim();
        }

        if (moneda !== undefined) {
            if (!validarStringRequerido(moneda) || moneda.trim().length > 10) {
                throw new ServerError("La moneda debe ser un texto de hasta 10 caracteres (ej: ARS, USD)", 400);
            }
            datos.moneda = moneda.trim().toUpperCase();
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        datos.fecha_actualizacion = new Date();
        const grupoActualizado = await actualizarGrupoPorId(grupo._id, datos);

        return response.status(200).json({
            ok: true,
            message: "Grupo actualizado correctamente",
            data: {
                grupo: grupoActualizado
            }
        });
    }

    async remove(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(
            request.params.grupo_id,
            request.user.id,
            { soloCreador: true }
        );

        await eliminarGastosPorGrupo(grupo._id);
        await eliminarPersonasPorGrupo(grupo._id);
        await eliminarGrupoPorId(grupo._id);

        return response.status(200).json({
            ok: true,
            message: "Grupo eliminado correctamente junto con sus personas y gastos"
        });
    }

    /* ---------- Personas del grupo ---------- */

    async getPersonas(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const personas = await obtenerPersonasPorGrupo(grupo._id);

        return response.status(200).json({
            ok: true,
            message: "Personas del grupo obtenidas correctamente",
            data: { personas }
        });
    }

    async addPersona(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(
            request.params.grupo_id,
            request.user.id,
            { soloCreador: true }
        );

        const { nombre, email, usuario_id, color } = request.body || {};
        /* Si no se indica color, crearPersona asigna automaticamente el menos usado del grupo */
        const colorSolicitado = validarColorPaleta(color, { opcional: true });

        /* Caso 1: se vincula explicitamente un usuario registrado por su id */
        if (usuario_id !== undefined && usuario_id !== null && usuario_id !== "") {
            if (!esObjectIdValido(String(usuario_id))) {
                throw new ServerError("usuario_id no es un id válido", 400);
            }

            const usuario = await buscarUsuarioPorId(String(usuario_id));

            if (!usuario) {
                throw new ServerError("Usuario no encontrado", 404);
            }

            const yaVinculado = await buscarPersonaPorGrupoYUsuario(grupo._id, usuario._id);

            if (yaVinculado) {
                throw new ServerError("Ese usuario ya es parte del grupo", 409);
            }

            if (nombre !== undefined && !validarStringRequerido(nombre)) {
                throw new ServerError("El nombre no puede estar vacío", 400);
            }

            const persona = await crearPersona({
                fk_id_grupo: grupo._id,
                nombre: nombre !== undefined ? nombre.trim() : usuario.nombre,
                email: usuario.email,
                fk_id_usuario: usuario._id,
                ...(colorSolicitado ? { color: colorSolicitado } : {})
            });

            return response.status(201).json({
                ok: true,
                message: "Persona agregada al grupo correctamente",
                data: { persona }
            });
        }

        /* Caso 2: persona por nombre/email. Si el email pertenece a un usuario registrado, se vincula automaticamente */
        if (nombre !== undefined && typeof nombre !== "string") {
            throw new ServerError("El nombre debe ser texto", 400);
        }

        if (email !== undefined && email !== null && typeof email !== "string") {
            throw new ServerError("El email debe ser texto", 400);
        }

        const emailNormalizado = typeof email === "string" ? email.trim().toLowerCase() : "";
        let usuarioVinculado = null;

        if (emailNormalizado !== "") {
            if (!validarEmail(emailNormalizado)) {
                throw new ServerError("El email no tiene un formato válido", 400);
            }

            const existenteConEmail = await buscarPersonaPorGrupoYEmail(grupo._id, emailNormalizado);

            if (existenteConEmail) {
                throw new ServerError("Ya existe una persona con ese email en el grupo", 409);
            }

            usuarioVinculado = await buscarUsuarioPorEmailInsensible(emailNormalizado);

            if (usuarioVinculado) {
                const yaVinculado = await buscarPersonaPorGrupoYUsuario(grupo._id, usuarioVinculado._id);

                if (yaVinculado) {
                    throw new ServerError("Ese email pertenece a un usuario que ya está vinculado a otra persona del grupo", 409);
                }
            }
        }

        const nombreFinal = validarStringRequerido(nombre)
            ? nombre.trim()
            : (usuarioVinculado ? usuarioVinculado.nombre : null);

        if (!nombreFinal) {
            throw new ServerError("El campo nombre es requerido (o indicá el email de un usuario registrado)", 400);
        }

        const persona = await crearPersona({
            fk_id_grupo: grupo._id,
            nombre: nombreFinal,
            email: usuarioVinculado ? usuarioVinculado.email : emailNormalizado,
            fk_id_usuario: usuarioVinculado ? usuarioVinculado._id : null,
            ...(colorSolicitado ? { color: colorSolicitado } : {})
        });

        return response.status(201).json({
            ok: true,
            message: "Persona agregada al grupo correctamente",
            data: { persona }
        });
    }

    async updatePersona(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(
            request.params.grupo_id,
            request.user.id,
            { soloCreador: true }
        );

        const { persona_id } = request.params;

        if (!esObjectIdValido(persona_id)) {
            throw new ServerError("El id de la persona no es válido", 400);
        }

        const persona = await obtenerPersonaPorIdYGrupo(persona_id, grupo._id);

        if (!persona) {
            throw new ServerError("Persona no encontrada en el grupo", 404);
        }

        const { nombre, email, usuario_id, color } = request.body || {};
        const datos = {};

        if (nombre !== undefined) {
            if (!validarStringRequerido(nombre)) {
                throw new ServerError("El nombre no puede estar vacío", 400);
            }
            datos.nombre = nombre.trim();
        }

        if (color !== undefined) {
            datos.color = validarColorPaleta(color);
        }

        if (usuario_id !== undefined) {
            if (usuario_id === null || usuario_id === "") {
                datos.fk_id_usuario = null;
            } else {
                if (!esObjectIdValido(String(usuario_id))) {
                    throw new ServerError("usuario_id no es un id válido", 400);
                }

                const usuario = await buscarUsuarioPorId(String(usuario_id));

                if (!usuario) {
                    throw new ServerError("Usuario no encontrado", 404);
                }

                const yaVinculado = await buscarPersonaPorGrupoYUsuario(grupo._id, usuario._id);

                if (yaVinculado && String(yaVinculado._id) !== String(persona._id)) {
                    throw new ServerError("Ese usuario ya está vinculado a otra persona del grupo", 409);
                }

                datos.fk_id_usuario = usuario._id;

                if (email === undefined) {
                    datos.email = usuario.email;
                }
            }
        }

        if (email !== undefined) {
            if (email !== null && typeof email !== "string") {
                throw new ServerError("El email debe ser texto", 400);
            }

            const emailNormalizado = typeof email === "string" ? email.trim().toLowerCase() : "";

            if (emailNormalizado !== "") {
                if (!validarEmail(emailNormalizado)) {
                    throw new ServerError("El email no tiene un formato válido", 400);
                }

                const existente = await buscarPersonaPorGrupoYEmail(grupo._id, emailNormalizado);

                if (existente && String(existente._id) !== String(persona._id)) {
                    throw new ServerError("Ya existe otra persona con ese email en el grupo", 409);
                }

                const usuario = await buscarUsuarioPorEmailInsensible(emailNormalizado);

                if (usuario) {
                    const yaVinculado = await buscarPersonaPorGrupoYUsuario(grupo._id, usuario._id);

                    if (yaVinculado && String(yaVinculado._id) !== String(persona._id)) {
                        throw new ServerError("Ese email pertenece a un usuario vinculado a otra persona del grupo", 409);
                    }
                }

                datos.email = usuario ? usuario.email : emailNormalizado;

                if (usuario_id === undefined) {
                    datos.fk_id_usuario = usuario ? usuario._id : null;
                }
            } else {
                datos.email = "";

                if (usuario_id === undefined) {
                    datos.fk_id_usuario = null;
                }
            }
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        let personaActualizada = await actualizarPersonaPorId(persona._id, datos);
        personaActualizada = await asegurarColorPersona(personaActualizada);

        return response.status(200).json({
            ok: true,
            message: "Persona actualizada correctamente",
            data: { persona: personaActualizada }
        });
    }

    async removePersona(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(
            request.params.grupo_id,
            request.user.id,
            { soloCreador: true }
        );

        const { persona_id } = request.params;

        if (!esObjectIdValido(persona_id)) {
            throw new ServerError("El id de la persona no es válido", 400);
        }

        const persona = await obtenerPersonaPorIdYGrupo(persona_id, grupo._id);

        if (!persona) {
            throw new ServerError("Persona no encontrada en el grupo", 404);
        }

        if (
            idDeUsuarioDePersona(persona) &&
            String(idDeUsuarioDePersona(persona)) === String(grupo.fk_id_creador)
        ) {
            throw new ServerError("No se puede quitar del grupo a la persona vinculada al creador", 400);
        }

        const gastosAsociados = await contarGastosConPersona(grupo._id, persona._id);

        if (gastosAsociados > 0) {
            throw new ServerError(
                `La persona tiene ${gastosAsociados} gasto(s) asociado(s) en el grupo. Eliminá o reasigná esos gastos antes de quitarla`,
                409
            );
        }

        await eliminarPersonaPorId(persona._id);

        return response.status(200).json({
            ok: true,
            message: "Persona eliminada del grupo correctamente"
        });
    }
}

const grupoCuentasClarasController = new GrupoCuentasClarasController();
export default grupoCuentasClarasController;
