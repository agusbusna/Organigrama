import {
    actualizarGastoPorId,
    crearGasto,
    eliminarGastoPorId,
    obtenerGastoPorId,
    obtenerGastoPorIdYGrupo,
    obtenerGastosPorGrupo,
    obtenerGastosRawPorGrupo
} from "../repository/gasto.repository.js";
import { obtenerPersonasPorGrupo } from "../repository/personaGrupo.repository.js";
import ServerError from "../utils/serverError.utils.js";
import {
    escaparRegex,
    esObjectIdValido,
    redondear2,
    validarStringRequerido
} from "../utils/validations.utils.js";
import {
    TIPOS_DIVISION,
    construirParticipantes,
    normalizarCategoria,
    obtenerGrupoConAcceso,
    validarFecha,
    validarMonto
} from "../utils/cuentasClaras.utils.js";

/* Construye el filtro de Mongoose para listar gastos y calcular estadisticas */
function construirFiltroGastos(query = {}) {
    const { categoria, pagador_id, persona_id, desde, hasta } = query;
    const filtro = {};

    if (categoria !== undefined && categoria !== "") {
        filtro.categoria = new RegExp(`^${escaparRegex(String(categoria).trim())}$`, "i");
    }

    if (pagador_id !== undefined && pagador_id !== "") {
        if (!esObjectIdValido(pagador_id)) {
            throw new ServerError("pagador_id no es un id válido", 400);
        }
        filtro.fk_id_pagador = pagador_id;
    }

    if (persona_id !== undefined && persona_id !== "") {
        if (!esObjectIdValido(persona_id)) {
            throw new ServerError("persona_id no es un id válido", 400);
        }
        filtro.$or = [
            { fk_id_pagador: persona_id },
            { "participantes.fk_id_persona": persona_id }
        ];
    }

    let fechaDesde = null;
    let fechaHasta = null;

    if (desde !== undefined && desde !== "") {
        fechaDesde = validarFecha(desde, "desde");
    }

    if (hasta !== undefined && hasta !== "") {
        fechaHasta = validarFecha(hasta, "hasta");

        /* Si "hasta" viene solo como fecha (YYYY-MM-DD), incluir todo ese dia */
        if (typeof hasta === "string" && /^\d{4}-\d{2}-\d{2}$/.test(hasta.trim())) {
            fechaHasta.setUTCHours(23, 59, 59, 999);
        }
    }

    if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) {
        throw new ServerError("La fecha 'desde' no puede ser posterior a 'hasta'", 400);
    }

    if (fechaDesde || fechaHasta) {
        filtro.fecha = {};
        if (fechaDesde) filtro.fecha.$gte = fechaDesde;
        if (fechaHasta) filtro.fecha.$lte = fechaHasta;
    }

    return filtro;
}

function buscarPersonaDelGrupo(personasGrupo, persona_id, campo) {
    if (!esObjectIdValido(String(persona_id ?? ""))) {
        throw new ServerError(`${campo} no es un id válido`, 400);
    }

    const persona = personasGrupo.find((personaGrupo) => String(personaGrupo._id) === String(persona_id));

    if (!persona) {
        throw new ServerError(`${campo} debe ser una persona que pertenezca al grupo`, 400);
    }

    return persona;
}

function validarTipoDivision(tipo) {
    if (!TIPOS_DIVISION.includes(tipo)) {
        throw new ServerError("tipo_division debe ser 'equitativa' o 'personalizada'", 400);
    }
}

class GastoCuentasClarasController {
    /* ---------- Gastos ---------- */

    async create(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const personasGrupo = await obtenerPersonasPorGrupo(grupo._id);

        const { descripcion, monto, categoria, fecha, pagador_id, participantes, tipo_division } = request.body || {};

        if (!validarStringRequerido(descripcion)) {
            throw new ServerError("El campo descripcion es requerido", 400);
        }

        const montoValidado = validarMonto(monto, "monto");
        const categoriaFinal = normalizarCategoria(categoria);
        const fechaFinal = fecha === undefined || fecha === null || fecha === ""
            ? new Date()
            : validarFecha(fecha, "fecha");

        if (pagador_id === undefined || pagador_id === null || pagador_id === "") {
            throw new ServerError("El campo pagador_id es requerido", 400);
        }

        buscarPersonaDelGrupo(personasGrupo, pagador_id, "pagador_id");

        const tipoDivisionFinal = tipo_division === undefined ? "equitativa" : tipo_division;
        validarTipoDivision(tipoDivisionFinal);

        const participantesCalculados = construirParticipantes({
            monto: montoValidado,
            tipo_division: tipoDivisionFinal,
            participantes,
            personasGrupo
        });

        const gasto = await crearGasto({
            fk_id_grupo: grupo._id,
            descripcion: descripcion.trim(),
            monto: montoValidado,
            categoria: categoriaFinal,
            fecha: fechaFinal,
            fk_id_pagador: pagador_id,
            tipo_division: tipoDivisionFinal,
            participantes: participantesCalculados,
            fk_id_creador: request.user.id
        });

        const gastoPopulado = await obtenerGastoPorId(gasto._id);

        return response.status(201).json({
            ok: true,
            message: "Gasto registrado correctamente",
            data: { gasto: gastoPopulado }
        });
    }

    async getAll(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const filtro = construirFiltroGastos(request.query);
        const gastos = await obtenerGastosPorGrupo(grupo._id, filtro);
        const totalCentavos = gastos.reduce((acumulado, gasto) => acumulado + Math.round(gasto.monto * 100), 0);

        return response.status(200).json({
            ok: true,
            message: "Gastos obtenidos correctamente",
            data: {
                gastos,
                cantidad: gastos.length,
                total: totalCentavos / 100,
                moneda: grupo.moneda
            }
        });
    }

    async getById(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const { gasto_id } = request.params;

        if (!esObjectIdValido(gasto_id)) {
            throw new ServerError("El id del gasto no es válido", 400);
        }

        const gasto = await obtenerGastoPorIdYGrupo(gasto_id, grupo._id);

        if (!gasto) {
            throw new ServerError("Gasto no encontrado", 404);
        }

        return response.status(200).json({
            ok: true,
            message: "Gasto obtenido correctamente",
            data: { gasto }
        });
    }

    async update(request, response) {
        const { grupo, esCreador } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const { gasto_id } = request.params;

        if (!esObjectIdValido(gasto_id)) {
            throw new ServerError("El id del gasto no es válido", 400);
        }

        const gasto = await obtenerGastoPorIdYGrupo(gasto_id, grupo._id);

        if (!gasto) {
            throw new ServerError("Gasto no encontrado", 404);
        }

        if (!esCreador && String(gasto.fk_id_creador) !== String(request.user.id)) {
            throw new ServerError("Solo el creador del grupo o quien registró el gasto puede modificarlo", 403);
        }

        const body = request.body || {};
        const personasGrupo = await obtenerPersonasPorGrupo(grupo._id);
        const datos = {};

        if (body.descripcion !== undefined) {
            if (!validarStringRequerido(body.descripcion)) {
                throw new ServerError("El campo descripcion no puede estar vacío", 400);
            }
            datos.descripcion = body.descripcion.trim();
        }

        if (body.categoria !== undefined) {
            datos.categoria = normalizarCategoria(body.categoria);
        }

        if (body.fecha !== undefined) {
            datos.fecha = validarFecha(body.fecha, "fecha");
        }

        const montoFinal = body.monto !== undefined ? validarMonto(body.monto, "monto") : gasto.monto;

        if (body.monto !== undefined) {
            datos.monto = montoFinal;
        }

        if (body.pagador_id !== undefined) {
            buscarPersonaDelGrupo(personasGrupo, body.pagador_id, "pagador_id");
            datos.fk_id_pagador = body.pagador_id;
        }

        const tipoFinal = body.tipo_division !== undefined ? body.tipo_division : gasto.tipo_division;
        validarTipoDivision(tipoFinal);

        /* Ojo: gasto viene con los participantes populados, por eso se toma el _id */
        const idsParticipantesActuales = gasto.participantes.map((participante) =>
            String(participante.fk_id_persona?._id ?? participante.fk_id_persona)
        );
        const cambioMonto = Math.round(montoFinal * 100) !== Math.round(gasto.monto * 100);
        const cambioTipo = tipoFinal !== gasto.tipo_division;
        const requiereRecalculo = body.participantes !== undefined || cambioTipo || cambioMonto;

        if (requiereRecalculo) {
            let participantesInput;

            if (body.participantes !== undefined) {
                participantesInput = body.participantes;
            } else if (tipoFinal === "equitativa") {
                /* Se redistribuye el monto en partes iguales entre los mismos participantes */
                participantesInput = idsParticipantesActuales;
            } else {
                throw new ServerError(
                    "Para cambiar el monto o la división de un gasto personalizado debés enviar participantes con sus nuevos montos",
                    400
                );
            }

            datos.participantes = construirParticipantes({
                monto: montoFinal,
                tipo_division: tipoFinal,
                participantes: participantesInput,
                personasGrupo
            });
            datos.tipo_division = tipoFinal;
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        datos.fecha_actualizacion = new Date();
        await actualizarGastoPorId(gasto._id, datos);

        const gastoActualizado = await obtenerGastoPorId(gasto._id);

        return response.status(200).json({
            ok: true,
            message: "Gasto actualizado correctamente",
            data: { gasto: gastoActualizado }
        });
    }

    async remove(request, response) {
        const { grupo, esCreador } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const { gasto_id } = request.params;

        if (!esObjectIdValido(gasto_id)) {
            throw new ServerError("El id del gasto no es válido", 400);
        }

        const gasto = await obtenerGastoPorIdYGrupo(gasto_id, grupo._id);

        if (!gasto) {
            throw new ServerError("Gasto no encontrado", 404);
        }

        if (!esCreador && String(gasto.fk_id_creador) !== String(request.user.id)) {
            throw new ServerError("Solo el creador del grupo o quien registró el gasto puede eliminarlo", 403);
        }

        await eliminarGastoPorId(gasto._id);

        return response.status(200).json({
            ok: true,
            message: "Gasto eliminado correctamente"
        });
    }

    /* ---------- Balances: quien debe a quien ---------- */

    async getBalances(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const personas = await obtenerPersonasPorGrupo(grupo._id);
        const gastos = await obtenerGastosRawPorGrupo(grupo._id);

        /* Se trabaja en centavos para evitar errores de redondeo con decimales */
        const mapa = new Map();

        personas.forEach((persona) => {
            mapa.set(String(persona._id), {
                persona: {
                    _id: persona._id,
                    nombre: persona.nombre,
                    email: persona.email,
                    color: persona.color,
                    fk_id_usuario: persona.fk_id_usuario?._id ?? persona.fk_id_usuario ?? null,
                    vinculada: Boolean(persona.fk_id_usuario)
                },
                pagado_centavos: 0,
                corresponde_centavos: 0
            });
        });

        let totalCentavos = 0;

        gastos.forEach((gasto) => {
            const montoCentavos = Math.round(gasto.monto * 100);
            totalCentavos += montoCentavos;

            const entradaPagador = mapa.get(String(gasto.fk_id_pagador));

            if (entradaPagador) {
                entradaPagador.pagado_centavos += montoCentavos;
            }

            gasto.participantes.forEach((participante) => {
                const entrada = mapa.get(String(participante.fk_id_persona));

                if (entrada) {
                    entrada.corresponde_centavos += Math.round(participante.monto * 100);
                }
            });
        });

        const balances = [...mapa.values()].map((entrada) => {
            const balanceCentavos = entrada.pagado_centavos - entrada.corresponde_centavos;
            let situacion = "a_mano";

            if (balanceCentavos > 0) situacion = "le_deben";
            else if (balanceCentavos < 0) situacion = "debe";

            return {
                persona: entrada.persona,
                pagado: entrada.pagado_centavos / 100,
                le_corresponde: entrada.corresponde_centavos / 100,
                balance: balanceCentavos / 100,
                situacion
            };
        });

        /* Transferencias sugeridas: los que deben le pagan a los que pusieron de mas */
        const acreedores = balances
            .filter((balance) => balance.balance > 0)
            .map((balance) => ({ persona: balance.persona, centavos: Math.round(balance.balance * 100) }))
            .sort((a, b) => b.centavos - a.centavos);

        const deudores = balances
            .filter((balance) => balance.balance < 0)
            .map((balance) => ({ persona: balance.persona, centavos: Math.round(-balance.balance * 100) }))
            .sort((a, b) => b.centavos - a.centavos);

        const transferencias_sugeridas = [];
        let i = 0;
        let j = 0;

        while (i < deudores.length && j < acreedores.length) {
            const montoCentavos = Math.min(deudores[i].centavos, acreedores[j].centavos);

            if (montoCentavos > 0) {
                transferencias_sugeridas.push({
                    deudor: {
                        _id: deudores[i].persona._id,
                        nombre: deudores[i].persona.nombre,
                        color: deudores[i].persona.color
                    },
                    acreedor: {
                        _id: acreedores[j].persona._id,
                        nombre: acreedores[j].persona.nombre,
                        color: acreedores[j].persona.color
                    },
                    monto: montoCentavos / 100
                });
            }

            deudores[i].centavos -= montoCentavos;
            acreedores[j].centavos -= montoCentavos;

            if (deudores[i].centavos === 0) i++;
            if (acreedores[j].centavos === 0) j++;
        }

        return response.status(200).json({
            ok: true,
            message: "Balances calculados correctamente",
            data: {
                grupo_id: grupo._id,
                moneda: grupo.moneda,
                total_gastado: totalCentavos / 100,
                balances,
                transferencias_sugeridas
            }
        });
    }

    /* ---------- Estadisticas para graficos ---------- */

    async getEstadisticas(request, response) {
        const { grupo } = await obtenerGrupoConAcceso(request.params.grupo_id, request.user.id);
        const filtro = construirFiltroGastos(request.query);
        const gastos = await obtenerGastosRawPorGrupo(grupo._id, filtro);
        const personas = await obtenerPersonasPorGrupo(grupo._id);

        const nombresPersonas = new Map(personas.map((persona) => [String(persona._id), persona.nombre]));
        const coloresPersonas = new Map(personas.map((persona) => [String(persona._id), persona.color]));
        const categorias = new Map();
        const pagadores = new Map();
        const meses = new Map();
        const participaciones = new Map();

        /* Se inicializan todas las personas del grupo para que aparezcan aunque no hayan participado */
        personas.forEach((persona) => {
            participaciones.set(String(persona._id), {
                persona_id: persona._id,
                nombre: persona.nombre,
                color: persona.color,
                corresponde_centavos: 0
            });
        });

        let totalCentavos = 0;

        gastos.forEach((gasto) => {
            const centavos = Math.round(gasto.monto * 100);
            totalCentavos += centavos;

            const categoria = gasto.categoria || "Otros";
            const registroCategoria = categorias.get(categoria) || { categoria, total_centavos: 0, cantidad: 0 };
            registroCategoria.total_centavos += centavos;
            registroCategoria.cantidad += 1;
            categorias.set(categoria, registroCategoria);

            const idPagador = String(gasto.fk_id_pagador);
            const registroPagador = pagadores.get(idPagador) || {
                persona_id: gasto.fk_id_pagador,
                nombre: nombresPersonas.get(idPagador) || "Persona eliminada",
                color: coloresPersonas.get(idPagador) || null,
                total_centavos: 0,
                cantidad: 0
            };
            registroPagador.total_centavos += centavos;
            registroPagador.cantidad += 1;
            pagadores.set(idPagador, registroPagador);

            const mes = gasto.fecha.toISOString().slice(0, 7);
            const registroMes = meses.get(mes) || { mes, total_centavos: 0, cantidad: 0 };
            registroMes.total_centavos += centavos;
            registroMes.cantidad += 1;
            meses.set(mes, registroMes);

            gasto.participantes.forEach((participante) => {
                const idParticipante = String(participante.fk_id_persona);
                const registro = participaciones.get(idParticipante) || {
                    persona_id: participante.fk_id_persona,
                    nombre: nombresPersonas.get(idParticipante) || "Persona eliminada",
                    color: coloresPersonas.get(idParticipante) || null,
                    corresponde_centavos: 0
                };
                registro.corresponde_centavos += Math.round(participante.monto * 100);
                participaciones.set(idParticipante, registro);
            });
        });

        const total = totalCentavos / 100;

        const por_categoria = [...categorias.values()]
            .map((registro) => ({
                categoria: registro.categoria,
                total: registro.total_centavos / 100,
                cantidad: registro.cantidad,
                porcentaje: totalCentavos > 0
                    ? redondear2((registro.total_centavos / totalCentavos) * 100)
                    : 0
            }))
            .sort((a, b) => b.total - a.total);

        const por_pagador = [...pagadores.values()]
            .map((registro) => ({
                persona_id: registro.persona_id,
                nombre: registro.nombre,
                color: registro.color,
                total: registro.total_centavos / 100,
                cantidad: registro.cantidad
            }))
            .sort((a, b) => b.total - a.total);

        const por_mes = [...meses.values()]
            .map((registro) => ({
                mes: registro.mes,
                total: registro.total_centavos / 100,
                cantidad: registro.cantidad
            }))
            .sort((a, b) => a.mes.localeCompare(b.mes));

        const por_persona = [...participaciones.values()]
            .map((registro) => ({
                persona_id: registro.persona_id,
                nombre: registro.nombre,
                color: registro.color,
                le_corresponde: registro.corresponde_centavos / 100
            }))
            .sort((a, b) => b.le_corresponde - a.le_corresponde);

        return response.status(200).json({
            ok: true,
            message: "Estadísticas calculadas correctamente",
            data: {
                grupo_id: grupo._id,
                moneda: grupo.moneda,
                filtros: {
                    desde: request.query.desde || null,
                    hasta: request.query.hasta || null
                },
                total_gastado: total,
                cantidad_gastos: gastos.length,
                promedio_por_gasto: gastos.length > 0 ? redondear2(total / gastos.length) : 0,
                por_categoria,
                por_pagador,
                por_mes,
                por_persona
            }
        });
    }
}

const gastoCuentasClarasController = new GastoCuentasClarasController();
export default gastoCuentasClarasController;
