import jwt from "jsonwebtoken";
import ENVIRONMENT from "../config/environment.config.js";
import {
    actualizarEspacioPorId,
    crearEspacio,
    eliminarEspacioPorId,
    obtenerEspaciosPorIds
} from "../repository/espacio.repository.js";
import {
    actualizarParticipantePorId,
    buscarParticipantePorEspacioYEmail,
    buscarParticipantePorEspacioYUsuario,
    contarOrganizadoresActivos,
    crearParticipante,
    eliminarParticipantesPorEspacio,
    obtenerParticipacionesDeUsuario,
    obtenerParticipantePorIdYEspacio,
    obtenerParticipantesPorEspacio
} from "../repository/participanteEspacio.repository.js";
import {
    buscarInvitacionPorHash,
    crearInvitacion,
    eliminarInvitacionesPorEspacio,
    incrementarUsosInvitacion,
    obtenerInvitacionesPorEspacio,
    revocarInvitacionPorId
} from "../repository/invitacionEspacio.repository.js";
import { buscarUsuarioPorEmailInsensible, buscarUsuarioPorId } from "../repository/user.repository.js";
import { obtenerGrupoPorId } from "../repository/grupoCuentasClaras.repository.js";
import { obtenerPersonasPorGrupo } from "../repository/personaGrupo.repository.js";
import ServerError from "../utils/serverError.utils.js";
import { esObjectIdValido, validarEmail, validarStringRequerido } from "../utils/validations.utils.js";
import { validarColorPaleta } from "../utils/colores.utils.js";
import {
    SUGERENCIAS_POR_TIPO,
    generarTokenInvitacion,
    hashearTokenInvitacion,
    normalizarCategorias,
    sugerenciasParaTipo,
    validarFechaOpcional,
    validarRolEspacio,
    validarTipoEspacio
} from "../utils/espacios.utils.js";
import {
    TIPO_TOKEN_INVITADO,
    firmarTokenInvitado,
    obtenerEspacioConAcceso
} from "../utils/espacioAcceso.utils.js";

/* Hook extensible para validar saldo pendiente antes de eliminar a un participante.
   En Fase 3 consulta gastos y pagos en ARS y USD por separado. */
let calcularSaldosParticipanteFn = async () => ({ ARS: 0, USD: 0 });

export function registrarCalculadorSaldos(fn) {
    calcularSaldosParticipanteFn = fn;
}

/* Hook extensible para resumen de pendientes del Espacio (Fase 2) */
let obtenerResumenListasEspacioFn = async () => ({
    cantidad_listas: 0,
    items_pendientes: 0,
    items_asignados_a_mi: 0
});

export function registrarResumenListas(fn) {
    obtenerResumenListasEspacioFn = fn;
}

/* Hook extensible para saldos por moneda del Espacio (Fase 3) */
let obtenerSaldosEspacioFn = async () => ({
    ARS: { balances: [], transferencias_sugeridas: [], total_gastado_centavos: 0 },
    USD: { balances: [], transferencias_sugeridas: [], total_gastado_centavos: 0 }
});

export function registrarResumenSaldosEspacio(fn) {
    obtenerSaldosEspacioFn = fn;
}

/* Hook extensible para crear listas sugeridas al crear un Espacio (Fase 2) */
let crearListasSugeridasFn = async () => [];

export function registrarCreadorListasSugeridas(fn) {
    crearListasSugeridasFn = fn;
}

function saldoMiParticipante(saldosPorMoneda, participanteId) {
    const id = String(participanteId);
    const resultado = { ARS: 0, USD: 0 };

    for (const moneda of ["ARS", "USD"]) {
        const balances = saldosPorMoneda?.[moneda]?.balances || [];
        const encontrado = balances.find((b) => String(b.persona?._id ?? b.participante_id) === id);
        resultado[moneda] = encontrado ? (encontrado.balance_centavos ?? Math.round((encontrado.balance || 0) * 100)) : 0;
    }

    return resultado;
}

async function verificarInvitacionValida(rawToken) {
    if (!validarStringRequerido(rawToken)) {
        throw new ServerError("Token de invitación requerido", 400);
    }

    const token_hash = hashearTokenInvitacion(rawToken.trim());
    const invitacion = await buscarInvitacionPorHash(token_hash);

    if (!invitacion) {
        throw new ServerError("El link de invitación no existe o no es válido", 404);
    }

    if (invitacion.revocada) {
        throw new ServerError("Este link de invitación fue revocado por el organizador", 410);
    }

    if (invitacion.fecha_expiracion && new Date(invitacion.fecha_expiracion) < new Date()) {
        throw new ServerError("Este link de invitación expiró", 410);
    }

    return invitacion;
}

class EspacioController {
    async getSugerencias(request, response) {
        return response.status(200).json({
            ok: true,
            message: "Sugerencias obtenidas correctamente",
            data: { sugerencias: SUGERENCIAS_POR_TIPO }
        });
    }

    async create(request, response) {
        if (request.actor.tipo !== "usuario") {
            throw new ServerError("Los invitados no pueden crear espacios", 403);
        }

        const {
            nombre,
            tipo = "otro",
            fecha_inicio,
            fecha_fin,
            categorias_gasto,
            crear_listas_sugeridas = false,
            listas_sugeridas
        } = request.body || {};

        if (!validarStringRequerido(nombre)) {
            throw new ServerError("El nombre del espacio es requerido", 400);
        }

        validarTipoEspacio(tipo);

        const fechaInicio = validarFechaOpcional(fecha_inicio, "fecha_inicio");
        const fechaFin = validarFechaOpcional(fecha_fin, "fecha_fin");

        if (fechaInicio && fechaFin && fechaInicio > fechaFin) {
            throw new ServerError("La fecha de inicio no puede ser posterior a la fecha de fin", 400);
        }

        const categorias = normalizarCategorias(categorias_gasto, tipo);
        const usuario = await buscarUsuarioPorId(request.user.id);

        const espacio = await crearEspacio({
            nombre: nombre.trim(),
            tipo,
            fecha_inicio: fechaInicio,
            fecha_fin: fechaFin,
            categorias_gasto: categorias,
            fk_id_creador: request.user.id
        });

        /* El creador ingresa automaticamente como organizador */
        const organizador = await crearParticipante({
            fk_id_espacio: espacio._id,
            nombre: usuario?.nombre || request.user.name || "Yo",
            email: usuario?.email || request.user.email || "",
            rol: "organizador",
            fk_id_usuario: request.user.id
        });

        let listasCreadas = [];

        if (crear_listas_sugeridas || Array.isArray(listas_sugeridas)) {
            const plantillaListas = Array.isArray(listas_sugeridas)
                ? listas_sugeridas
                : sugerenciasParaTipo(tipo).listas;

            listasCreadas = await crearListasSugeridasFn(espacio, organizador, request.user.id, plantillaListas);
        }

        return response.status(201).json({
            ok: true,
            message: "Espacio creado correctamente",
            data: {
                espacio: {
                    ...espacio.toObject(),
                    mi_rol: "organizador",
                    mi_participante_id: organizador._id
                },
                participantes: [organizador],
                listas_creadas: listasCreadas
            }
        });
    }

    async getAll(request, response) {
        let participaciones = [];

        if (request.actor.tipo === "invitado") {
            const p = await obtenerParticipantePorIdYEspacio(request.actor.participante_id, request.actor.espacio_id);
            if (p) participaciones = [p];
        } else {
            participaciones = await obtenerParticipacionesDeUsuario(request.user.id);
        }

        const ids = participaciones.map((p) => p.fk_id_espacio);
        const espacios = await obtenerEspaciosPorIds(ids);

        const mapaParticipacion = new Map(
            participaciones.map((p) => [String(p.fk_id_espacio), p])
        );

        const espaciosEnriquecidos = [];

        for (const espacio of espacios) {
            const miP = mapaParticipacion.get(String(espacio._id));
            const participantes = await obtenerParticipantesPorEspacio(espacio._id);
            const resumenListas = await obtenerResumenListasEspacioFn(espacio._id, miP?._id);
            const saldos = await obtenerSaldosEspacioFn(espacio._id);

            espaciosEnriquecidos.push({
                ...espacio,
                mi_rol: miP?.rol || "participante",
                mi_participante_id: miP?._id || null,
                cantidad_participantes: participantes.length,
                resumen: {
                    ...resumenListas,
                    mi_saldo_centavos: miP ? saldoMiParticipante(saldos, miP._id) : { ARS: 0, USD: 0 }
                }
            });
        }

        return response.status(200).json({
            ok: true,
            message: "Espacios obtenidos correctamente",
            data: { espacios: espaciosEnriquecidos }
        });
    }

    async getById(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );

        const participantes = await obtenerParticipantesPorEspacio(espacio._id);
        const resumenListas = await obtenerResumenListasEspacioFn(espacio._id, participante._id);
        const saldos = await obtenerSaldosEspacioFn(espacio._id);

        return response.status(200).json({
            ok: true,
            message: "Espacio obtenido correctamente",
            data: {
                espacio: {
                    ...espacio,
                    mi_rol: participante.rol,
                    mi_participante_id: participante._id,
                    es_invitado: request.actor.tipo === "invitado"
                },
                participantes,
                sugerencias: sugerenciasParaTipo(espacio.tipo),
                resumen: {
                    ...resumenListas,
                    mi_saldo_centavos: saldoMiParticipante(saldos, participante._id),
                    saldos_por_moneda: saldos
                }
            }
        });
    }

    async update(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { nombre, tipo, fecha_inicio, fecha_fin, categorias_gasto } = request.body || {};
        const datos = {};

        if (nombre !== undefined) {
            if (!validarStringRequerido(nombre)) {
                throw new ServerError("El nombre no puede estar vacío", 400);
            }
            datos.nombre = nombre.trim();
        }

        if (tipo !== undefined) {
            validarTipoEspacio(tipo);
            datos.tipo = tipo;
        }

        if (fecha_inicio !== undefined) {
            datos.fecha_inicio = validarFechaOpcional(fecha_inicio, "fecha_inicio");
        }

        if (fecha_fin !== undefined) {
            datos.fecha_fin = validarFechaOpcional(fecha_fin, "fecha_fin");
        }

        const inicioFinal = datos.fecha_inicio !== undefined ? datos.fecha_inicio : espacio.fecha_inicio;
        const finFinal = datos.fecha_fin !== undefined ? datos.fecha_fin : espacio.fecha_fin;

        if (inicioFinal && finFinal && new Date(inicioFinal) > new Date(finFinal)) {
            throw new ServerError("La fecha de inicio no puede ser posterior a la fecha de fin", 400);
        }

        if (categorias_gasto !== undefined) {
            datos.categorias_gasto = normalizarCategorias(categorias_gasto, datos.tipo || espacio.tipo);
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        datos.fecha_actualizacion = new Date();
        const actualizado = await actualizarEspacioPorId(espacio._id, datos);

        return response.status(200).json({
            ok: true,
            message: "Espacio actualizado correctamente",
            data: {
                espacio: {
                    ...actualizado,
                    mi_rol: participante.rol,
                    mi_participante_id: participante._id
                }
            }
        });
    }

    async remove(request, response) {
        if (request.actor.tipo !== "usuario") {
            throw new ServerError("Los invitados no pueden eliminar el espacio", 403);
        }

        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        await eliminarInvitacionesPorEspacio(espacio._id);
        await eliminarParticipantesPorEspacio(espacio._id);
        await eliminarEspacioPorId(espacio._id);

        return response.status(200).json({
            ok: true,
            message: "Espacio eliminado correctamente"
        });
    }

    /* ---------- Participantes ---------- */

    async getParticipantes(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(request.params.espacio_id, request.actor);
        const incluirInactivos = request.query.incluir_inactivos === "true";
        const participantes = await obtenerParticipantesPorEspacio(espacio._id, { incluirInactivos });

        return response.status(200).json({
            ok: true,
            message: "Participantes obtenidos correctamente",
            data: { participantes }
        });
    }

    async addParticipante(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { nombre, email, rol = "participante", color } = request.body || {};

        validarRolEspacio(rol);

        const colorSolicitado = validarColorPaleta(color, { opcional: true });
        const emailNorm = typeof email === "string" ? email.trim().toLowerCase() : "";
        let usuarioVinculado = null;

        if (emailNorm) {
            if (!validarEmail(emailNorm)) {
                throw new ServerError("El email no tiene un formato válido", 400);
            }

            const yaEmail = await buscarParticipantePorEspacioYEmail(espacio._id, emailNorm);
            if (yaEmail) {
                throw new ServerError("Ya existe un participante con ese email en el espacio", 409);
            }

            usuarioVinculado = await buscarUsuarioPorEmailInsensible(emailNorm);

            if (usuarioVinculado) {
                const yaUser = await buscarParticipantePorEspacioYUsuario(espacio._id, usuarioVinculado._id);
                if (yaUser) {
                    throw new ServerError("Ese usuario ya participa en este espacio", 409);
                }
            }
        }

        const nombreFinal = validarStringRequerido(nombre)
            ? nombre.trim()
            : (usuarioVinculado ? usuarioVinculado.nombre : "");

        if (!nombreFinal) {
            throw new ServerError("Ingresá al menos un nombre para sumar al participante", 400);
        }

        const participante = await crearParticipante({
            fk_id_espacio: espacio._id,
            nombre: nombreFinal,
            email: usuarioVinculado ? usuarioVinculado.email : emailNorm,
            rol,
            fk_id_usuario: usuarioVinculado ? usuarioVinculado._id : null,
            ...(colorSolicitado ? { color: colorSolicitado } : {})
        });

        return response.status(201).json({
            ok: true,
            message: usuarioVinculado
                ? `${participante.nombre} se sumó al espacio y quedó vinculado a su cuenta.`
                : `${participante.nombre} se sumó al espacio como invitado.`,
            data: { participante }
        });
    }

    async updateParticipante(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { participante_id } = request.params;
        if (!esObjectIdValido(participante_id)) {
            throw new ServerError("El id del participante no es válido", 400);
        }

        const participante = await obtenerParticipantePorIdYEspacio(participante_id, espacio._id);
        if (!participante) {
            throw new ServerError("Participante no encontrado en el espacio", 404);
        }

        const { nombre, email, rol, color } = request.body || {};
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

        if (rol !== undefined) {
            validarRolEspacio(rol);

            if (participante.rol === "organizador" && rol === "participante") {
                const cantOrgs = await contarOrganizadoresActivos(espacio._id);
                if (cantOrgs <= 1) {
                    throw new ServerError("Tiene que quedar al menos un organizador en el espacio", 400);
                }
            }

            datos.rol = rol;
        }

        if (email !== undefined) {
            const emailNorm = typeof email === "string" ? email.trim().toLowerCase() : "";

            if (emailNorm) {
                if (!validarEmail(emailNorm)) {
                    throw new ServerError("El email no tiene un formato válido", 400);
                }

                const yaEmail = await buscarParticipantePorEspacioYEmail(espacio._id, emailNorm);
                if (yaEmail && String(yaEmail._id) !== String(participante._id)) {
                    throw new ServerError("Ya existe otro participante con ese email en el espacio", 409);
                }

                datos.email = emailNorm;

                if (!participante.fk_id_usuario) {
                    const usuario = await buscarUsuarioPorEmailInsensible(emailNorm);
                    if (usuario) {
                        const yaUser = await buscarParticipantePorEspacioYUsuario(espacio._id, usuario._id);
                        if (!yaUser || String(yaUser._id) === String(participante._id)) {
                            datos.fk_id_usuario = usuario._id;
                        }
                    }
                }
            } else {
                datos.email = "";
            }
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        const actualizado = await actualizarParticipantePorId(participante._id, datos);

        return response.status(200).json({
            ok: true,
            message: "Participante actualizado correctamente",
            data: { participante: actualizado }
        });
    }

    async removeParticipante(request, response) {
        const { espacio, participante: yo } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { participante_id } = request.params;
        if (!esObjectIdValido(participante_id)) {
            throw new ServerError("El id del participante no es válido", 400);
        }

        const objetivo = await obtenerParticipantePorIdYEspacio(participante_id, espacio._id);
        if (!objetivo) {
            throw new ServerError("Participante no encontrado en el espacio", 404);
        }

        if (String(objetivo._id) === String(yo._id)) {
            const cantOrgs = await contarOrganizadoresActivos(espacio._id);
            if (cantOrgs <= 1) {
                throw new ServerError("No podés darte de baja si sos el único organizador", 400);
            }
        }

        if (objetivo.rol === "organizador") {
            const cantOrgs = await contarOrganizadoresActivos(espacio._id);
            if (cantOrgs <= 1) {
                throw new ServerError("No se puede eliminar al único organizador del espacio", 400);
            }
        }

        /* No se puede eliminar a alguien con saldo pendiente en ARS o USD */
        const saldos = await calcularSaldosParticipanteFn(espacio._id, objetivo._id);
        const arsPendiente = Number(saldos?.ARS || 0);
        const usdPendiente = Number(saldos?.USD || 0);

        if (arsPendiente !== 0 || usdPendiente !== 0) {
            const detalles = [];
            if (arsPendiente !== 0) detalles.push(`ARS ${(arsPendiente / 100).toFixed(2)}`);
            if (usdPendiente !== 0) detalles.push(`USD ${(usdPendiente / 100).toFixed(2)}`);

            throw new ServerError(
                `No podés eliminar a ${objetivo.nombre} porque tiene saldo pendiente (${detalles.join(" · ")}). Saldá las cuentas primero.`,
                409
            );
        }

        /* Baja logica: conserva el historial de gastos e items */
        await actualizarParticipantePorId(objetivo._id, { activo: false });

        return response.status(200).json({
            ok: true,
            message: `${objetivo.nombre} fue dado de baja del espacio. Se conserva su historial.`
        });
    }

    /* ---------- Invitaciones por link (revocables) ---------- */

    async getInvitaciones(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const invitaciones = await obtenerInvitacionesPorEspacio(espacio._id);

        return response.status(200).json({
            ok: true,
            message: "Invitaciones obtenidas correctamente",
            data: { invitaciones }
        });
    }

    async createInvitacion(request, response) {
        if (request.actor.tipo !== "usuario") {
            throw new ServerError("Solo un organizador con cuenta puede generar links de invitación", 403);
        }

        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { etiqueta = "", dias_expiracion } = request.body || {};

        let fecha_expiracion = null;
        if (dias_expiracion !== undefined && dias_expiracion !== null && dias_expiracion !== "") {
            const dias = Number(dias_expiracion);
            if (!Number.isFinite(dias) || dias <= 0 || dias > 365) {
                throw new ServerError("dias_expiracion debe ser un número entre 1 y 365", 400);
            }
            fecha_expiracion = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
        }

        const rawToken = generarTokenInvitacion();
        const token_hash = hashearTokenInvitacion(rawToken);

        const invitacion = await crearInvitacion({
            fk_id_espacio: espacio._id,
            token_hash,
            etiqueta: typeof etiqueta === "string" ? etiqueta.trim().slice(0, 80) : "",
            fecha_expiracion,
            fk_id_creador: request.user.id
        });

        return response.status(201).json({
            ok: true,
            message: "Link de invitación generado",
            data: {
                invitacion: {
                    _id: invitacion._id,
                    etiqueta: invitacion.etiqueta,
                    revocada: invitacion.revocada,
                    fecha_expiracion: invitacion.fecha_expiracion,
                    fecha_creacion: invitacion.fecha_creacion,
                    usos: invitacion.usos
                },
                token: rawToken,
                ruta: `/invitacion/${rawToken}`
            }
        });
    }

    async revocarInvitacion(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { invitacion_id } = request.params;
        if (!esObjectIdValido(invitacion_id)) {
            throw new ServerError("El id de la invitación no es válido", 400);
        }

        const invitacion = await revocarInvitacionPorId(invitacion_id, espacio._id);
        if (!invitacion) {
            throw new ServerError("Invitación no encontrada", 404);
        }

        return response.status(200).json({
            ok: true,
            message: "Link de invitación revocado. Nadie más podrá entrar con ese link.",
            data: { invitacion }
        });
    }

    /* ---------- Rutas publicas de invitacion y reclamo ---------- */

    async getInvitacionPublica(request, response) {
        const invitacion = await verificarInvitacionValida(request.params.token);
        const { obtenerEspacioPorId } = await import("../repository/espacio.repository.js");
        const espacio = await obtenerEspacioPorId(invitacion.fk_id_espacio);

        if (!espacio) {
            throw new ServerError("El espacio de esta invitación ya no existe", 404);
        }

        const participantes = await obtenerParticipantesPorEspacio(espacio._id);

        return response.status(200).json({
            ok: true,
            message: "Invitación válida",
            data: {
                espacio: {
                    _id: espacio._id,
                    nombre: espacio.nombre,
                    tipo: espacio.tipo,
                    fecha_inicio: espacio.fecha_inicio,
                    fecha_fin: espacio.fecha_fin
                },
                etiqueta: invitacion.etiqueta,
                participantes_disponibles: participantes
                    .filter((p) => !p.fk_id_usuario)
                    .map((p) => ({
                        _id: p._id,
                        nombre: p.nombre,
                        color: p.color
                    }))
            }
        });
    }

    /* Permite entrar como invitado (solo con nombre o eligiendo un invitado existente)
       o unirse con una cuenta de usuario si viene Authorization Bearer de sesion. */
    async aceptarInvitacion(request, response) {
        const invitacion = await verificarInvitacionValida(request.params.token);
        const { obtenerEspacioPorId } = await import("../repository/espacio.repository.js");
        const espacio = await obtenerEspacioPorId(invitacion.fk_id_espacio);

        if (!espacio) {
            throw new ServerError("El espacio de esta invitación ya no existe", 404);
        }

        const { nombre, participante_id } = request.body || {};

        /* Si el caller trae un token de sesion valido, se une como usuario registrado */
        const authHeader = request.headers.authorization;
        let usuarioSesion = null;

        if (authHeader && authHeader.startsWith("Bearer ")) {
            try {
                const payload = jwt.verify(authHeader.slice(7).trim(), ENVIRONMENT.JWT_SECRET_KEY);
                if (payload.tipo === "sesion") {
                    usuarioSesion = await buscarUsuarioPorId(payload.id);
                }
            } catch {
                usuarioSesion = null;
            }
        }

        if (usuarioSesion) {
            let participante = await buscarParticipantePorEspacioYUsuario(espacio._id, usuarioSesion._id);

            if (!participante) {
                if (participante_id && esObjectIdValido(String(participante_id))) {
                    const candidato = await obtenerParticipantePorIdYEspacio(participante_id, espacio._id);
                    if (candidato && !candidato.fk_id_usuario) {
                        participante = await actualizarParticipantePorId(candidato._id, {
                            fk_id_usuario: usuarioSesion._id,
                            email: candidato.email || usuarioSesion.email
                        });
                    }
                }

                if (!participante) {
                    participante = await crearParticipante({
                        fk_id_espacio: espacio._id,
                        nombre: validarStringRequerido(nombre) ? nombre.trim() : usuarioSesion.nombre,
                        email: usuarioSesion.email,
                        rol: "participante",
                        fk_id_usuario: usuarioSesion._id
                    });
                }

                await incrementarUsosInvitacion(invitacion._id);
            }

            return response.status(200).json({
                ok: true,
                message: `Te uniste a "${espacio.nombre}"`,
                data: {
                    modo: "usuario",
                    espacio_id: espacio._id,
                    participante
                }
            });
        }

        /* Modo invitado sin cuenta */
        let participante = null;

        if (participante_id && esObjectIdValido(String(participante_id))) {
            const candidato = await obtenerParticipantePorIdYEspacio(participante_id, espacio._id);
            if (!candidato) {
                throw new ServerError("El participante elegido no existe en este espacio", 404);
            }
            if (candidato.fk_id_usuario) {
                throw new ServerError("Ese participante ya tiene una cuenta asociada. Iniciá sesión para entrar.", 409);
            }
            participante = candidato;
        } else {
            if (!validarStringRequerido(nombre)) {
                throw new ServerError("Escribí tu nombre para entrar al espacio", 400);
            }

            participante = await crearParticipante({
                fk_id_espacio: espacio._id,
                nombre: nombre.trim(),
                rol: "participante",
                fk_id_usuario: null
            });
        }

        await incrementarUsosInvitacion(invitacion._id);

        const guest_token = firmarTokenInvitado({
            espacio_id: espacio._id,
            participante_id: participante._id,
            invitacion_id: invitacion._id,
            nombre: participante.nombre
        });

        return response.status(200).json({
            ok: true,
            message: `Entraste a "${espacio.nombre}" como ${participante.nombre}`,
            data: {
                modo: "invitado",
                guest_token,
                espacio_id: espacio._id,
                participante
            }
        });
    }

    /* Cuando un invitado luego se registra e inicia sesion, vincula su participante
       sin perder items ni gastos. */
    async reclamarInvitado(request, response) {
        const { guest_token } = request.body || {};

        if (!validarStringRequerido(guest_token)) {
            throw new ServerError("guest_token es requerido", 400);
        }

        let datos;
        try {
            datos = jwt.verify(guest_token.trim(), ENVIRONMENT.JWT_SECRET_KEY);
        } catch {
            throw new ServerError("El token de invitado no es válido o expiró", 401);
        }

        if (datos.tipo !== TIPO_TOKEN_INVITADO) {
            throw new ServerError("El token no corresponde a un invitado", 400);
        }

        const participante = await obtenerParticipantePorIdYEspacio(datos.participante_id, datos.espacio_id);

        if (!participante) {
            throw new ServerError("No se encontró el perfil de invitado", 404);
        }

        if (participante.fk_id_usuario) {
            if (String(participante.fk_id_usuario._id ?? participante.fk_id_usuario) === String(request.user.id)) {
                return response.status(200).json({
                    ok: true,
                    message: "Tu perfil de invitado ya estaba vinculado a tu cuenta",
                    data: { espacio_id: datos.espacio_id, participante }
                });
            }
            throw new ServerError("Ese perfil de invitado ya está vinculado a otra cuenta", 409);
        }

        const yaEnEspacio = await buscarParticipantePorEspacioYUsuario(datos.espacio_id, request.user.id);
        if (yaEnEspacio) {
            return response.status(200).json({
                ok: true,
                message: "Ya participabas en este espacio con tu cuenta",
                data: { espacio_id: datos.espacio_id, participante: yaEnEspacio }
            });
        }

        const usuario = await buscarUsuarioPorId(request.user.id);
        const actualizado = await actualizarParticipantePorId(participante._id, {
            fk_id_usuario: request.user.id,
            email: participante.email || usuario?.email || ""
        });

        return response.status(200).json({
            ok: true,
            message: "¡Listo! Vinculamos tu historial de invitado a tu cuenta.",
            data: {
                espacio_id: datos.espacio_id,
                participante: actualizado
            }
        });
    }

    /* Crea un Espacio importando las personas de un grupo legacy de Cuentas Claras */
    async importarGrupoLegacy(request, response) {
        if (request.actor.tipo !== "usuario") {
            throw new ServerError("Solo usuarios registrados pueden importar grupos", 403);
        }

        const { grupo_id, tipo = "otro" } = request.body || {};

        if (!esObjectIdValido(String(grupo_id ?? ""))) {
            throw new ServerError("grupo_id no es válido", 400);
        }

        validarTipoEspacio(tipo);

        const grupo = await obtenerGrupoPorId(grupo_id);
        if (!grupo) {
            throw new ServerError("Grupo no encontrado", 404);
        }

        if (String(grupo.fk_id_creador) !== String(request.user.id)) {
            throw new ServerError("Solo el creador del grupo puede convertirlo en Espacio", 403);
        }

        const espacio = await crearEspacio({
            nombre: grupo.nombre,
            tipo,
            categorias_gasto: normalizarCategorias(undefined, tipo),
            fk_id_creador: request.user.id,
            fk_id_grupo_origen: grupo._id
        });

        const personas = await obtenerPersonasPorGrupo(grupo._id);
        const participantesCreados = [];

        for (const p of personas) {
            const usuarioId = p.fk_id_usuario?._id ?? p.fk_id_usuario ?? null;
            const esCreador = usuarioId && String(usuarioId) === String(request.user.id);
            const creado = await crearParticipante({
                fk_id_espacio: espacio._id,
                nombre: p.nombre,
                email: p.email || "",
                color: p.color || "",
                rol: esCreador ? "organizador" : "participante",
                fk_id_usuario: usuarioId
            });
            participantesCreados.push(creado);
        }

        return response.status(201).json({
            ok: true,
            message: "Espacio creado a partir del grupo (el grupo original se conserva intacto)",
            data: {
                espacio,
                participantes: participantesCreados
            }
        });
    }
}

const espacioController = new EspacioController();
export default espacioController;
