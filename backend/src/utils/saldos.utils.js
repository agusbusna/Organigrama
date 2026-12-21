import ServerError from "./serverError.utils.js";

export const MONEDAS_SOPORTADAS = ["ARS", "USD"];
export const TIPOS_DIVISION_ESPACIO = ["equitativa", "porcentaje", "partes", "exacta"];

/* Convierte un monto en string o numero a centavos ENTEROS sin usar aritmetica float propensa a error.
   Soporta "40000", "40000.50", "40000,50", "40.000,50". */
export function parsearMontoACentavos(valor, campo = "monto") {
    if (valor === undefined || valor === null || valor === "") {
        throw new ServerError(`El campo ${campo} es requerido`, 400);
    }

    if (typeof valor === "number") {
        if (!Number.isFinite(valor) || valor <= 0) {
            throw new ServerError(`${campo} debe ser mayor a 0`, 400);
        }
        const texto = valor.toFixed(2);
        return parsearMontoACentavos(texto, campo);
    }

    if (typeof valor !== "string") {
        throw new ServerError(`${campo} debe ser un número válido`, 400);
    }

    let limpio = valor.trim().replace(/\s+/g, "").replace(/^\$/, "");

    if (!limpio) {
        throw new ServerError(`${campo} debe ser mayor a 0`, 400);
    }

    /* Formato argentino "40.000,50" -> "40000.50" */
    if (limpio.includes(",") && limpio.includes(".")) {
        if (limpio.lastIndexOf(",") > limpio.lastIndexOf(".")) {
            limpio = limpio.replace(/\./g, "").replace(",", ".");
        } else {
            limpio = limpio.replace(/,/g, "");
        }
    } else if (limpio.includes(",")) {
        limpio = limpio.replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) {
        /* Separador de miles argentino sin decimales: "40.000" -> "40000" */
        limpio = limpio.replace(/\./g, "");
    }

    if (!/^\d+(\.\d{1,2})?$/.test(limpio)) {
        throw new ServerError(`${campo} debe tener formato numérico válido (hasta 2 decimales)`, 400);
    }

    const [enterosStr, decStr = ""] = limpio.split(".");
    const centavos = Number(enterosStr) * 100 + Number(decStr.padEnd(2, "0"));

    if (!Number.isSafeInteger(centavos) || centavos <= 0) {
        throw new ServerError(`${campo} debe ser mayor a 0`, 400);
    }

    return centavos;
}

export function fechaAPeriodo(fecha) {
    const d = fecha instanceof Date ? fecha : new Date(fecha);
    if (Number.isNaN(d.getTime())) {
        const ahora = new Date();
        return `${ahora.getUTCFullYear()}-${String(ahora.getUTCMonth() + 1).padStart(2, "0")}`;
    }
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function validarMoneda(moneda = "ARS") {
    const norm = String(moneda || "ARS").trim().toUpperCase();
    if (!MONEDAS_SOPORTADAS.includes(norm)) {
        throw new ServerError("La moneda debe ser 'ARS' o 'USD'", 400);
    }
    return norm;
}

export function validarTipoDivision(tipo = "equitativa") {
    if (!TIPOS_DIVISION_ESPACIO.includes(tipo)) {
        throw new ServerError("tipo_division debe ser 'equitativa', 'porcentaje', 'partes' o 'exacta'", 400);
    }
    return tipo;
}

/* Distribuye centavos exactos con el metodo de mayores restos (Hamilton):
   cada peso entero w_i sobre suma W recibe floor(total * w_i / W), y los centavos
   sobrantes se reparten de a 1 centavo a quienes tienen mayor resto fraccionario
   (desempate determinista por orden original). */
function repartirPorPesosEnteros(totalCentavos, pesos) {
    const sumaPesos = pesos.reduce((acc, p) => acc + p.peso, 0);
    if (sumaPesos <= 0) {
        throw new ServerError("La suma de pesos para dividir debe ser mayor a 0", 400);
    }

    const cuotas = pesos.map((item, indice) => {
        const numerador = BigInt(totalCentavos) * BigInt(item.peso);
        const divisor = BigInt(sumaPesos);
        const base = Number(numerador / divisor);
        const resto = Number(numerador % divisor);
        return { ...item, indice, monto_centavos: base, resto };
    });

    const asignado = cuotas.reduce((acc, c) => acc + c.monto_centavos, 0);
    const sobrante = totalCentavos - asignado;

    const ordenPorResto = [...cuotas].sort((a, b) => {
        if (b.resto !== a.resto) return b.resto - a.resto;
        return a.indice - b.indice;
    });

    for (let k = 0; k < sobrante; k++) {
        ordenPorResto[k].monto_centavos += 1;
    }

    return cuotas.map(({ fk_id_participante, monto_centavos, valor_division }) => ({
        fk_id_participante,
        monto_centavos,
        valor_division
    }));
}

/* Calcula la division exacta en centavos enteros.
   Regla de centavos sobrantes:
   - equitativa: base = floor(total / n); los r centavos sobrantes van de a 1 a los primeros r participantes.
   - porcentaje / partes: metodo de mayores restos (Hamilton) usando aritmetica BigInt exacta.
   - exacta: la suma de monto_centavos enviados debe coincidir exactamente con total. */
export function dividirMontoEnCentavos({ monto_centavos, tipo_division = "equitativa", participantes }) {
    if (!Number.isSafeInteger(monto_centavos) || monto_centavos <= 0) {
        throw new ServerError("monto_centavos debe ser un entero positivo", 400);
    }

    validarTipoDivision(tipo_division);

    if (!Array.isArray(participantes) || participantes.length === 0) {
        throw new ServerError("El gasto debe incluir al menos un participante", 400);
    }

    const vistos = new Set();

    if (tipo_division === "equitativa") {
        const ids = participantes.map((p) =>
            String(typeof p === "string" ? p : (p?.fk_id_participante ?? p?.participante_id ?? p?._id ?? ""))
        );

        for (const id of ids) {
            if (!id) throw new ServerError("Participante inválido", 400);
            if (vistos.has(id)) throw new ServerError("No se puede repetir un participante", 400);
            vistos.add(id);
        }

        const n = ids.length;
        const base = Math.floor(monto_centavos / n);
        const sobrante = monto_centavos - base * n;

        return ids.map((id, idx) => ({
            fk_id_participante: id,
            monto_centavos: base + (idx < sobrante ? 1 : 0),
            valor_division: 1
        }));
    }

    if (tipo_division === "porcentaje") {
        /* Porcentajes escalados x100 (basis points) para sumar exactamente 10000 (= 100.00%) sin floats */
        const pesos = [];
        let sumaBps = 0;

        for (const p of participantes) {
            const id = String(p?.fk_id_participante ?? p?.participante_id ?? p?._id ?? "");
            if (!id) throw new ServerError("Participante inválido", 400);
            if (vistos.has(id)) throw new ServerError("No se puede repetir un participante", 400);
            vistos.add(id);

            const bps = parsearPorcentajeABps(p.porcentaje ?? p.valor_division ?? p.valor);
            sumaBps += bps;
            pesos.push({ fk_id_participante: id, peso: bps, valor_division: bps / 100 });
        }

        if (sumaBps !== 10000) {
            throw new ServerError(
                `Los porcentajes deben sumar 100% (actualmente suman ${(sumaBps / 100).toFixed(2)}%)`,
                400
            );
        }

        return repartirPorPesosEnteros(monto_centavos, pesos);
    }

    if (tipo_division === "partes") {
        const pesos = [];

        for (const p of participantes) {
            const id = String(p?.fk_id_participante ?? p?.participante_id ?? p?._id ?? "");
            if (!id) throw new ServerError("Participante inválido", 400);
            if (vistos.has(id)) throw new ServerError("No se puede repetir un participante", 400);
            vistos.add(id);

            const raw = p.partes ?? p.valor_division ?? p.valor;
            const n = Number(raw);
            if (!Number.isFinite(n) || n <= 0) {
                throw new ServerError("Cada participante debe tener una cantidad de partes mayor a 0", 400);
            }
            /* Escala x1000 para soportar partes decimales como 0.5 o 1.5 como enteros */
            const pesoEntero = Math.round(n * 1000);
            pesos.push({ fk_id_participante: id, peso: pesoEntero, valor_division: n });
        }

        return repartirPorPesosEnteros(monto_centavos, pesos);
    }

    /* tipo_division === "exacta" */
    const resultado = [];
    let sumaCentavos = 0;

    for (const p of participantes) {
        const id = String(p?.fk_id_participante ?? p?.participante_id ?? p?._id ?? "");
        if (!id) throw new ServerError("Participante inválido", 400);
        if (vistos.has(id)) throw new ServerError("No se puede repetir un participante", 400);
        vistos.add(id);

        const c = p.monto_centavos !== undefined && Number.isInteger(p.monto_centavos)
            ? p.monto_centavos
            : parsearMontoACentavos(p.monto ?? p.valor_division ?? p.valor, "monto de participante");

        if (c < 0 || !Number.isSafeInteger(c)) {
            throw new ServerError("El monto de cada participante debe ser válido", 400);
        }

        sumaCentavos += c;
        resultado.push({ fk_id_participante: id, monto_centavos: c, valor_division: null });
    }

    if (sumaCentavos !== monto_centavos) {
        throw new ServerError(
            `La suma de los montos exactos (${(sumaCentavos / 100).toFixed(2)}) debe coincidir con el total (${(monto_centavos / 100).toFixed(2)})`,
            400
        );
    }

    return resultado;
}

function parsearPorcentajeABps(valor) {
    if (valor === undefined || valor === null || valor === "") {
        throw new ServerError("Falta el porcentaje de un participante", 400);
    }
    const str = String(valor).trim().replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(str)) {
        throw new ServerError("El porcentaje debe ser un número válido (hasta 2 decimales)", 400);
    }
    const [ent, dec = ""] = str.split(".");
    const bps = Number(ent) * 100 + Number(dec.padEnd(2, "0"));
    if (bps <= 0) {
        throw new ServerError("Cada porcentaje debe ser mayor a 0", 400);
    }
    return bps;
}

/* Calcula saldos netos y la menor cantidad simple de transferencias (greedy en centavos enteros)
   para una unica moneda, integrando gastos y pagos no anulados. */
export function calcularSaldosYTransferencias({
    participantes = [],
    gastos = [],
    pagos = [],
    moneda = "ARS",
    saldosInicialesPorId = {}
}) {
    const mapa = new Map();

    for (const p of participantes) {
        const id = String(p._id);
        const inicial = Number(saldosInicialesPorId[id] || 0);
        mapa.set(id, {
            persona: {
                _id: p._id,
                nombre: p.nombre,
                color: p.color || "",
                rol: p.rol || "participante",
                activo: p.activo !== false,
                fk_id_usuario: p.fk_id_usuario?._id ?? p.fk_id_usuario ?? null
            },
            pagado_centavos: 0,
            corresponde_centavos: 0,
            pagos_enviados_centavos: 0,
            pagos_recibidos_centavos: 0,
            saldo_inicial_centavos: inicial
        });
    }

    let total_gastado_centavos = 0;

    for (const gasto of gastos) {
        if ((gasto.moneda || "ARS") !== moneda) continue;
        const monto = Number(gasto.monto_centavos || 0);
        total_gastado_centavos += monto;

        const idPagador = String(gasto.fk_id_pagador?._id ?? gasto.fk_id_pagador);
        const pagador = mapa.get(idPagador);
        if (pagador) pagador.pagado_centavos += monto;

        for (const part of gasto.participantes || []) {
            const idPart = String(part.fk_id_participante?._id ?? part.fk_id_participante);
            const entrada = mapa.get(idPart);
            if (entrada) entrada.corresponde_centavos += Number(part.monto_centavos || 0);
        }
    }

    for (const pago of pagos) {
        if (pago.anulado) continue;
        if ((pago.moneda || "ARS") !== moneda) continue;
        const monto = Number(pago.monto_centavos || 0);

        const idPagador = String(pago.fk_id_pagador?._id ?? pago.fk_id_pagador);
        const idReceptor = String(pago.fk_id_receptor?._id ?? pago.fk_id_receptor);

        const pagador = mapa.get(idPagador);
        const receptor = mapa.get(idReceptor);

        if (pagador) pagador.pagos_enviados_centavos += monto;
        if (receptor) receptor.pagos_recibidos_centavos += monto;
    }

    const balances = [...mapa.values()].map((e) => {
        /* Saldo neto: (inicial + pagado en gastos - lo que le corresponde) + (pagos enviados - pagos recibidos) */
        const balance_centavos =
            e.saldo_inicial_centavos +
            e.pagado_centavos -
            e.corresponde_centavos +
            e.pagos_enviados_centavos -
            e.pagos_recibidos_centavos;

        let situacion = "a_mano";
        if (balance_centavos > 0) situacion = "le_deben";
        else if (balance_centavos < 0) situacion = "debe";

        return {
            persona: e.persona,
            saldo_inicial_centavos: e.saldo_inicial_centavos,
            pagado_centavos: e.pagado_centavos,
            corresponde_centavos: e.corresponde_centavos,
            pagos_enviados_centavos: e.pagos_enviados_centavos,
            pagos_recibidos_centavos: e.pagos_recibidos_centavos,
            balance_centavos,
            situacion
        };
    });

    /* Greedy determinista: mayores acreedores y mayores deudores primero (empates preservan orden) */
    const acreedores = balances
        .filter((b) => b.balance_centavos > 0)
        .map((b) => ({ persona: b.persona, centavos: b.balance_centavos }))
        .sort((a, b) => b.centavos - a.centavos);

    const deudores = balances
        .filter((b) => b.balance_centavos < 0)
        .map((b) => ({ persona: b.persona, centavos: -b.balance_centavos }))
        .sort((a, b) => b.centavos - a.centavos);

    const transferencias_sugeridas = [];
    let i = 0;
    let j = 0;

    while (i < deudores.length && j < acreedores.length) {
        const monto_centavos = Math.min(deudores[i].centavos, acreedores[j].centavos);

        if (monto_centavos > 0) {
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
                moneda,
                monto_centavos
            });
        }

        deudores[i].centavos -= monto_centavos;
        acreedores[j].centavos -= monto_centavos;

        if (deudores[i].centavos === 0) i += 1;
        if (acreedores[j].centavos === 0) j += 1;
    }

    return {
        moneda,
        total_gastado_centavos,
        balances,
        transferencias_sugeridas
    };
}
