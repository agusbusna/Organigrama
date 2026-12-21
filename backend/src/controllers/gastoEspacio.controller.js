import {
    actualizarGastoEspacioPorId,
    crearGastoEspacio,
    eliminarGastoEspacioPorId,
    obtenerGastoEspacioPorId,
    obtenerGastoEspacioPorIdYEspacio,
    obtenerGastosPorEspacio,
    obtenerGastosRawPorEspacio
} from "../repository/gastoEspacio.repository.js";
import {
    anularPagoEspacioPorId,
    crearPagoEspacio,
    obtenerPagoEspacioPorId,
    obtenerPagosPorEspacio,
    obtenerPagosRawPorEspacio
} from "../repository/pagoEspacio.repository.js";
import { obtenerParticipantesPorEspacio } from "../repository/participanteEspacio.repository.js";
import { guardarLista, obtenerListaPorId } from "../repository/lista.repository.js";
import ServerError from "../utils/serverError.utils.js";
import { esObjectIdValido, validarStringRequerido } from "../utils/validations.utils.js";
import { obtenerEspacioConAcceso } from "../utils/espacioAcceso.utils.js";
import {
    calcularSaldosYTransferencias,
    dividirMontoEnCentavos,
    fechaAPeriodo,
    parsearMontoACentavos,
    validarMoneda,
    validarTipoDivision
} from "../utils/saldos.utils.js";
import {
    registrarCalculadorSaldos,
    registrarResumenSaldosEspacio
} from "./espacio.controller.js";

function validarFechaGasto(valor) {
    if (!valor) return new Date();
    const d = new Date(valor);
    if (Number.isNaN(d.getTime())) {
        throw new ServerError("La fecha debe ser válida", 400);
    }
    return d;
}

export async function calcularSaldosPorMonedaDeEspacio(espacio_id) {
    const participantes = await obtenerParticipantesPorEspacio(espacio_id, { incluirInactivos: true });
    const gastos = await obtenerGastosRawPorEspacio(espacio_id);
    const pagos = await obtenerPagosRawPorEspacio(espacio_id, { anulado: false });

    return {
        ARS: calcularSaldosYTransferencias({ participantes, gastos, pagos, moneda: "ARS" }),
        USD: calcularSaldosYTransferencias({ participantes, gastos, pagos, moneda: "USD" })
    };
}

/* Conecta los hooks de EspacioController */
registrarResumenSaldosEspacio(calcularSaldosPorMonedaDeEspacio);

registrarCalculadorSaldos(async (espacio_id, participante_id) => {
    const saldos = await calcularSaldosPorMonedaDeEspacio(espacio_id);
    const id = String(participante_id);
    const ars = saldos.ARS.balances.find((b) => String(b.persona._id) === id)?.balance_centavos || 0;
    const usd = saldos.USD.balances.find((b) => String(b.persona._id) === id)?.balance_centavos || 0;
    return { ARS: ars, USD: usd };
});

class GastoEspacioController {
    async getAll(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(request.params.espacio_id, request.actor);
        const filtro = {};

        if (request.query.moneda) filtro.moneda = validarMoneda(request.query.moneda);
        if (request.query.categoria) filtro.categoria = request.query.categoria;
        if (request.query.periodo && /^\d{4}-\d{2}$/.test(request.query.periodo)) {
            filtro.periodo = request.query.periodo;
        }

        const gastos = await obtenerGastosPorEspacio(espacio._id, filtro);

        return response.status(200).json({
            ok: true,
            message: "Gastos obtenidos correctamente",
            data: { gastos }
        });
    }

    async create(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );

        const {
            concepto,
            monto,
            monto_centavos: montoCentavosInput,
            moneda = "ARS",
            categoria = "Otros",
            fecha,
            pagador_id,
            tipo_division = "equitativa",
            participantes: participantesInput,
            nota = "",
            origen_lista_id = null,
            origen_item_id = null
        } = request.body || {};

        if (!validarStringRequerido(concepto)) {
            throw new ServerError("El concepto del gasto es requerido", 400);
        }

        const monedaFinal = validarMoneda(moneda);
        const monto_centavos = montoCentavosInput !== undefined && Number.isInteger(montoCentavosInput) && montoCentavosInput > 0
            ? montoCentavosInput
            : parsearMontoACentavos(monto, "monto");

        const fechaFinal = validarFechaGasto(fecha);
        const periodo = fechaAPeriodo(fechaFinal);
        const tipoDivFinal = validarTipoDivision(tipo_division);

        const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id);
        const idsValidos = new Set(participantesEspacio.map((p) => String(p._id)));

        const idPagador = String(pagador_id || participante._id);
        if (!idsValidos.has(idPagador)) {
            throw new ServerError("Quién pagó debe ser un participante activo del espacio", 400);
        }

        const entradaDivision = Array.isArray(participantesInput) && participantesInput.length > 0
            ? participantesInput
            : participantesEspacio.map((p) => String(p._id));

        const division = dividirMontoEnCentavos({
            monto_centavos,
            tipo_division: tipoDivFinal,
            participantes: entradaDivision
        });

        for (const item of division) {
            if (!idsValidos.has(String(item.fk_id_participante))) {
                throw new ServerError("Todos los participantes del gasto deben pertenecer al espacio", 400);
            }
        }

        const gasto = await crearGastoEspacio({
            fk_id_espacio: espacio._id,
            concepto: concepto.trim(),
            moneda: monedaFinal,
            monto_centavos,
            categoria: validarStringRequerido(categoria) ? categoria.trim() : "Otros",
            fecha: fechaFinal,
            periodo,
            fk_id_pagador: idPagador,
            tipo_division: tipoDivFinal,
            participantes: division,
            nota: typeof nota === "string" ? nota.trim() : "",
            fk_id_lista_origen: origen_lista_id && esObjectIdValido(String(origen_lista_id)) ? origen_lista_id : null,
            origen_item_id: origen_item_id && esObjectIdValido(String(origen_item_id)) ? origen_item_id : null,
            fk_id_creador_participante: participante._id
        });

        /* Si vino desde un item comprado de una lista del Espacio, lo vinculamos */
        if (
            origen_lista_id &&
            origen_item_id &&
            esObjectIdValido(String(origen_lista_id)) &&
            esObjectIdValido(String(origen_item_id))
        ) {
            const lista = await obtenerListaPorId(origen_lista_id);
            if (lista && String(lista.fk_id_espacio) === String(espacio._id)) {
                const item = lista.items.id(origen_item_id);
                if (item) {
                    item.fk_id_gasto = gasto._id;
                    await guardarLista(lista);
                }
            }
        }

        const poblado = await obtenerGastoEspacioPorId(gasto._id);

        return response.status(201).json({
            ok: true,
            message: "Gasto registrado correctamente",
            data: { gasto: poblado }
        });
    }

    async update(request, response) {
        const { espacio, participante, esOrganizador } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const { gasto_id } = request.params;
        if (!esObjectIdValido(gasto_id)) {
            throw new ServerError("El id del gasto no es válido", 400);
        }

        const gasto = await obtenerGastoEspacioPorIdYEspacio(gasto_id, espacio._id);
        if (!gasto) {
            throw new ServerError("Gasto no encontrado en este espacio", 404);
        }

        const esCreadorGasto = String(gasto.fk_id_creador_participante ?? "") === String(participante._id);
        if (!esOrganizador && !esCreadorGasto) {
            throw new ServerError("Solo un organizador o quien cargó el gasto puede modificarlo", 403);
        }

        const body = request.body || {};
        const datos = {};

        if (body.concepto !== undefined) {
            if (!validarStringRequerido(body.concepto)) {
                throw new ServerError("El concepto no puede estar vacío", 400);
            }
            datos.concepto = body.concepto.trim();
        }

        if (body.moneda !== undefined) datos.moneda = validarMoneda(body.moneda);
        if (body.categoria !== undefined) datos.categoria = validarStringRequerido(body.categoria) ? body.categoria.trim() : "Otros";
        if (body.nota !== undefined) datos.nota = typeof body.nota === "string" ? body.nota.trim() : "";

        if (body.fecha !== undefined) {
            const f = validarFechaGasto(body.fecha);
            datos.fecha = f;
            datos.periodo = fechaAPeriodo(f);
        }

        const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id, { incluirInactivos: true });
        const idsValidos = new Set(participantesEspacio.map((p) => String(p._id)));

        if (body.pagador_id !== undefined) {
            if (!idsValidos.has(String(body.pagador_id))) {
                throw new ServerError("Pagador inválido", 400);
            }
            datos.fk_id_pagador = body.pagador_id;
        }

        const montoFinal = body.monto_centavos !== undefined && Number.isInteger(body.monto_centavos)
            ? body.monto_centavos
            : (body.monto !== undefined ? parsearMontoACentavos(body.monto, "monto") : gasto.monto_centavos);
        const tipoFinal = body.tipo_division !== undefined ? validarTipoDivision(body.tipo_division) : gasto.tipo_division;

        if (body.monto !== undefined || body.monto_centavos !== undefined) {
            datos.monto_centavos = montoFinal;
        }

        if (body.participantes !== undefined || body.tipo_division !== undefined || montoFinal !== gasto.monto_centavos) {
            const inputPart = body.participantes !== undefined
                ? body.participantes
                : (gasto.participantes || []).map((p) => ({
                    fk_id_participante: String(p.fk_id_participante?._id ?? p.fk_id_participante),
                    valor_division: p.valor_division
                }));

            const division = dividirMontoEnCentavos({
                monto_centavos: montoFinal,
                tipo_division: tipoFinal,
                participantes: inputPart
            });

            datos.tipo_division = tipoFinal;
            datos.participantes = division;
        }

        datos.fecha_actualizacion = new Date();
        const actualizado = await actualizarGastoEspacioPorId(gasto._id, datos);

        return response.status(200).json({
            ok: true,
            message: "Gasto actualizado correctamente",
            data: { gasto: actualizado }
        });
    }

    async remove(request, response) {
        const { espacio, participante, esOrganizador } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const { gasto_id } = request.params;
        if (!esObjectIdValido(gasto_id)) {
            throw new ServerError("El id del gasto no es válido", 400);
        }

        const gasto = await obtenerGastoEspacioPorIdYEspacio(gasto_id, espacio._id);
        if (!gasto) {
            throw new ServerError("Gasto no encontrado en este espacio", 404);
        }

        const esCreadorGasto = String(gasto.fk_id_creador_participante ?? "") === String(participante._id);
        if (!esOrganizador && !esCreadorGasto) {
            throw new ServerError("Solo un organizador o quien cargó el gasto puede eliminarlo", 403);
        }

        await eliminarGastoEspacioPorId(gasto._id);

        return response.status(200).json({
            ok: true,
            message: "Gasto eliminado correctamente"
        });
    }

    async getSaldos(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(request.params.espacio_id, request.actor);
        const saldos = await calcularSaldosPorMonedaDeEspacio(espacio._id);

        return response.status(200).json({
            ok: true,
            message: "Saldos calculados correctamente",
            data: {
                espacio_id: espacio._id,
                saldos_por_moneda: saldos
            }
        });
    }

    /* ---------- Pagos (totales o parciales con historial) ---------- */

    async getPagos(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(request.params.espacio_id, request.actor);
        const pagos = await obtenerPagosPorEspacio(espacio._id);

        return response.status(200).json({
            ok: true,
            message: "Historial de pagos obtenido",
            data: { pagos }
        });
    }

    async registrarPago(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );

        const { pagador_id, receptor_id, monto, monto_centavos: mcInput, moneda = "ARS", fecha, nota = "" } = request.body || {};
        const monedaFinal = validarMoneda(moneda);
        const monto_centavos = mcInput !== undefined && Number.isInteger(mcInput) && mcInput > 0
            ? mcInput
            : parsearMontoACentavos(monto, "monto");

        if (!pagador_id || !receptor_id) {
            throw new ServerError("Indicá quién paga y quién recibe", 400);
        }

        if (String(pagador_id) === String(receptor_id)) {
            throw new ServerError("Quién paga y quién recibe no pueden ser la misma persona", 400);
        }

        const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id, { incluirInactivos: true });
        const idsValidos = new Set(participantesEspacio.map((p) => String(p._id)));

        if (!idsValidos.has(String(pagador_id)) || !idsValidos.has(String(receptor_id))) {
            throw new ServerError("Ambos participantes deben pertenecer al espacio", 400);
        }

        const fechaFinal = validarFechaGasto(fecha);
        const pago = await crearPagoEspacio({
            fk_id_espacio: espacio._id,
            moneda: monedaFinal,
            monto_centavos,
            fk_id_pagador: pagador_id,
            fk_id_receptor: receptor_id,
            fecha: fechaFinal,
            periodo: fechaAPeriodo(fechaFinal),
            nota: typeof nota === "string" ? nota.trim() : "",
            fk_id_registrado_por: participante._id
        });

        const poblado = await obtenerPagoEspacioPorId(pago._id);

        return response.status(201).json({
            ok: true,
            message: "Pago registrado correctamente",
            data: { pago: poblado }
        });
    }

    async anularPago(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );

        const { pago_id } = request.params;
        if (!esObjectIdValido(pago_id)) {
            throw new ServerError("El id del pago no es válido", 400);
        }

        const pago = await anularPagoEspacioPorId(pago_id, espacio._id);
        if (!pago) {
            throw new ServerError("Pago no encontrado o ya anulado", 404);
        }

        return response.status(200).json({
            ok: true,
            message: "Pago anulado (se conserva en el historial)",
            data: { pago }
        });
    }
}

const gastoEspacioController = new GastoEspacioController();
export default gastoEspacioController;
