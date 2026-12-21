import {
    actualizarRecurrentePorId,
    crearRecurrente,
    obtenerRecurrentePorIdYEspacio,
    obtenerRecurrentesPorEspacio
} from "../repository/gastoRecurrente.repository.js";
import {
    crearGastoEspacio,
    obtenerGastoEspacioPorId,
    obtenerGastosRawPorEspacio
} from "../repository/gastoEspacio.repository.js";
import { obtenerPagosRawPorEspacio } from "../repository/pagoEspacio.repository.js";
import { obtenerParticipantesPorEspacio } from "../repository/participanteEspacio.repository.js";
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

function validarConvivencia(espacio) {
    if (espacio.tipo !== "convivencia") {
        throw new ServerError("Los gastos recurrentes y el resumen mensual son exclusivos de espacios de tipo Convivencia", 400);
    }
}

function validarPeriodo(valor) {
    if (!valor) return fechaAPeriodo(new Date());
    if (!/^\d{4}-\d{2}$/.test(String(valor).trim())) {
        throw new ServerError("El período debe tener formato YYYY-MM", 400);
    }
    return String(valor).trim();
}

/* Funcion pura reutilizable en tests:
   Calcula el resumen mensual de un periodo YYYY-MM arrastrando el saldo neto
   de todos los movimientos anteriores (periodo < mes). */
export function calcularResumenMensualConArrastre({
    participantes = [],
    gastos = [],
    pagos = [],
    periodo,
    moneda = "ARS"
}) {
    const gastosPrevios = gastos.filter((g) => g.periodo < periodo);
    const pagosPrevios = pagos.filter((p) => p.periodo < periodo && !p.anulado);

    const estadoPrevio = calcularSaldosYTransferencias({
        participantes,
        gastos: gastosPrevios,
        pagos: pagosPrevios,
        moneda
    });

    const saldosInicialesPorId = {};
    for (const b of estadoPrevio.balances) {
        saldosInicialesPorId[String(b.persona._id)] = b.balance_centavos;
    }

    const gastosMes = gastos.filter((g) => g.periodo === periodo);
    const pagosMes = pagos.filter((p) => p.periodo === periodo && !p.anulado);

    const estadoMes = calcularSaldosYTransferencias({
        participantes,
        gastos: gastosMes,
        pagos: pagosMes,
        moneda,
        saldosInicialesPorId
    });

    return {
        periodo,
        moneda,
        total_mes_centavos: estadoMes.total_gastado_centavos,
        cantidad_gastos_mes: gastosMes.length,
        saldo_arrastrado_por_persona: saldosInicialesPorId,
        balances: estadoMes.balances,
        transferencias_sugeridas: estadoMes.transferencias_sugeridas
    };
}

class RecurrenteController {
    async getAll(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(request.params.espacio_id, request.actor);
        validarConvivencia(espacio);

        const periodo = validarPeriodo(request.query.periodo);
        const recurrentes = await obtenerRecurrentesPorEspacio(espacio._id);
        const gastosMes = await obtenerGastosRawPorEspacio(espacio._id, { periodo });

        const gastosPorRecurrente = new Map();
        for (const g of gastosMes) {
            if (g.fk_id_recurrente) {
                gastosPorRecurrente.set(String(g.fk_id_recurrente), g);
            }
        }

        const items = recurrentes.map((r) => {
            const cargado = gastosPorRecurrente.get(String(r._id)) || null;
            return {
                ...r,
                cargado_en_periodo: Boolean(cargado),
                gasto_periodo: cargado
                    ? {
                        _id: cargado._id,
                        monto_centavos: cargado.monto_centavos,
                        fecha: cargado.fecha
                    }
                    : null
            };
        });

        return response.status(200).json({
            ok: true,
            message: "Gastos recurrentes obtenidos",
            data: { periodo, recurrentes: items }
        });
    }

    async create(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        validarConvivencia(espacio);

        const {
            concepto,
            categoria = "Servicios",
            moneda = "ARS",
            monto,
            pagador_default_id,
            tipo_division = "equitativa",
            dia_vencimiento
        } = request.body || {};

        if (!validarStringRequerido(concepto)) {
            throw new ServerError("El concepto del gasto recurrente es requerido", 400);
        }

        const monedaFinal = validarMoneda(moneda);
        const monto_centavos_base = parsearMontoACentavos(monto, "monto");
        const tipoFinal = validarTipoDivision(tipo_division);

        const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id);
        const pagadorFinal = pagador_default_id && esObjectIdValido(String(pagador_default_id))
            ? pagador_default_id
            : participante._id;

        const recurrente = await crearRecurrente({
            fk_id_espacio: espacio._id,
            concepto: concepto.trim(),
            categoria: validarStringRequerido(categoria) ? categoria.trim() : "Servicios",
            moneda: monedaFinal,
            monto_centavos_base,
            fk_id_pagador_default: pagadorFinal,
            tipo_division: tipoFinal,
            participantes: participantesEspacio.map((p) => ({
                fk_id_participante: p._id,
                valor_division: 1
            })),
            dia_vencimiento: dia_vencimiento ? Math.min(31, Math.max(1, Number(dia_vencimiento))) : null
        });

        return response.status(201).json({
            ok: true,
            message: "Gasto recurrente creado",
            data: { recurrente }
        });
    }

    async update(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        validarConvivencia(espacio);

        const rec = await obtenerRecurrentePorIdYEspacio(request.params.recurrente_id, espacio._id);
        if (!rec) throw new ServerError("Gasto recurrente no encontrado", 404);

        const { concepto, categoria, moneda, monto, pagador_default_id, dia_vencimiento } = request.body || {};
        const datos = {};

        if (concepto !== undefined && validarStringRequerido(concepto)) datos.concepto = concepto.trim();
        if (categoria !== undefined && validarStringRequerido(categoria)) datos.categoria = categoria.trim();
        if (moneda !== undefined) datos.moneda = validarMoneda(moneda);
        if (monto !== undefined) datos.monto_centavos_base = parsearMontoACentavos(monto, "monto");
        if (pagador_default_id !== undefined && esObjectIdValido(String(pagador_default_id))) {
            datos.fk_id_pagador_default = pagador_default_id;
        }
        if (dia_vencimiento !== undefined) {
            datos.dia_vencimiento = dia_vencimiento ? Math.min(31, Math.max(1, Number(dia_vencimiento))) : null;
        }

        const actualizado = await actualizarRecurrentePorId(rec._id, datos);

        return response.status(200).json({
            ok: true,
            message: "Gasto recurrente actualizado",
            data: { recurrente: actualizado }
        });
    }

    async remove(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );
        validarConvivencia(espacio);

        const rec = await obtenerRecurrentePorIdYEspacio(request.params.recurrente_id, espacio._id);
        if (!rec) throw new ServerError("Gasto recurrente no encontrado", 404);

        await actualizarRecurrentePorId(rec._id, { activo: false });

        return response.status(200).json({
            ok: true,
            message: "Gasto recurrente dado de baja (los meses ya cargados se conservan)"
        });
    }

    /* Carga un recurrente como gasto real del mes indicado, con monto editable */
    async cargarEnPeriodo(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        validarConvivencia(espacio);

        const rec = await obtenerRecurrentePorIdYEspacio(request.params.recurrente_id, espacio._id);
        if (!rec) throw new ServerError("Gasto recurrente no encontrado", 404);

        const { periodo: periodoBody, monto, pagador_id, fecha } = request.body || {};
        const periodo = validarPeriodo(periodoBody);
        const monto_centavos = monto !== undefined && String(monto).trim() !== ""
            ? parsearMontoACentavos(monto, "monto")
            : rec.monto_centavos_base;

        const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id);
        const idsParticipantes = participantesEspacio.map((p) => String(p._id));

        const division = dividirMontoEnCentavos({
            monto_centavos,
            tipo_division: "equitativa",
            participantes: idsParticipantes
        });

        const fechaFinal = fecha
            ? new Date(fecha)
            : new Date(`${periodo}-${String(rec.dia_vencimiento || 1).padStart(2, "0")}T12:00:00Z`);

        const idPagador = pagador_id && esObjectIdValido(String(pagador_id))
            ? pagador_id
            : (rec.fk_id_pagador_default || participante._id);

        const gasto = await crearGastoEspacio({
            fk_id_espacio: espacio._id,
            concepto: `${rec.concepto} (${periodo})`,
            moneda: rec.moneda,
            monto_centavos,
            categoria: rec.categoria,
            fecha: Number.isNaN(fechaFinal.getTime()) ? new Date() : fechaFinal,
            periodo,
            fk_id_pagador: idPagador,
            tipo_division: "equitativa",
            participantes: division,
            fk_id_recurrente: rec._id,
            fk_id_creador_participante: participante._id
        });

        const poblado = await obtenerGastoEspacioPorId(gasto._id);

        return response.status(201).json({
            ok: true,
            message: `${rec.concepto} cargado en ${periodo}`,
            data: { gasto: poblado }
        });
    }

    async getResumenMensual(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(request.params.espacio_id, request.actor);
        validarConvivencia(espacio);

        const periodo = validarPeriodo(request.query.periodo);
        const participantes = await obtenerParticipantesPorEspacio(espacio._id, { incluirInactivos: true });
        const gastos = await obtenerGastosRawPorEspacio(espacio._id);
        const pagos = await obtenerPagosRawPorEspacio(espacio._id, { anulado: false });

        return response.status(200).json({
            ok: true,
            message: "Resumen mensual calculado con arrastre del mes anterior",
            data: {
                periodo,
                ARS: calcularResumenMensualConArrastre({ participantes, gastos, pagos, periodo, moneda: "ARS" }),
                USD: calcularResumenMensualConArrastre({ participantes, gastos, pagos, periodo, moneda: "USD" })
            }
        });
    }
}

const recurrenteController = new RecurrenteController();
export default recurrenteController;
