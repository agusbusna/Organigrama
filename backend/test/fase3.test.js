import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    calcularSaldosYTransferencias,
    dividirMontoEnCentavos,
    parsearMontoACentavos
} from "../src/utils/saldos.utils.js";

describe("Fase 3 - Gastos, pagos y saldos en centavos enteros", () => {
    it("PRUEBA OBLIGATORIA: 4 personas, Ana paga $40.000 y Beto $20.000 en partes iguales", () => {
        const ana = { _id: "ana", nombre: "Ana", color: "#4f46e5" };
        const beto = { _id: "beto", nombre: "Beto", color: "#2563eb" };
        const caro = { _id: "caro", nombre: "Caro", color: "#0f766e" };
        const dani = { _id: "dani", nombre: "Dani", color: "#b45309" };
        const participantes = [ana, beto, caro, dani];
        const ids = participantes.map((p) => p._id);

        const gasto1 = {
            moneda: "ARS",
            monto_centavos: parsearMontoACentavos("40.000"),
            fk_id_pagador: ana._id,
            participantes: dividirMontoEnCentavos({
                monto_centavos: 4000000,
                tipo_division: "equitativa",
                participantes: ids
            })
        };

        const gasto2 = {
            moneda: "ARS",
            monto_centavos: parsearMontoACentavos("20000"),
            fk_id_pagador: beto._id,
            participantes: dividirMontoEnCentavos({
                monto_centavos: 2000000,
                tipo_division: "equitativa",
                participantes: ids
            })
        };

        const resultado = calcularSaldosYTransferencias({
            participantes,
            gastos: [gasto1, gasto2],
            pagos: [],
            moneda: "ARS"
        });

        assert.equal(resultado.total_gastado_centavos, 6000000);

        const byId = Object.fromEntries(resultado.balances.map((b) => [b.persona._id, b.balance_centavos]));
        assert.equal(byId.ana, 2500000);
        assert.equal(byId.beto, 500000);
        assert.equal(byId.caro, -1500000);
        assert.equal(byId.dani, -1500000);

        assert.deepEqual(
            resultado.transferencias_sugeridas.map((t) => ({
                de: t.deudor.nombre,
                a: t.acreedor.nombre,
                monto_centavos: t.monto_centavos
            })),
            [
                { de: "Caro", a: "Ana", monto_centavos: 1500000 },
                { de: "Dani", a: "Ana", monto_centavos: 1000000 },
                { de: "Dani", a: "Beto", monto_centavos: 500000 }
            ]
        );
    });

    it("parsea montos enteros y con coma/punto argentino sin float", () => {
        assert.equal(parsearMontoACentavos("40000"), 4000000);
        assert.equal(parsearMontoACentavos("40.000,50"), 4000050);
        assert.equal(parsearMontoACentavos("100.25"), 10025);
        assert.equal(parsearMontoACentavos("19,99"), 1999);
        assert.throws(() => parsearMontoACentavos("0"));
        assert.throws(() => parsearMontoACentavos("-100"));
    });

    it("reparte centavos sobrantes exactamente en division equitativa", () => {
        const res = dividirMontoEnCentavos({
            monto_centavos: 10000, // $100,00
            tipo_division: "equitativa",
            participantes: ["a", "b", "c"]
        });
        assert.deepEqual(
            res.map((r) => r.monto_centavos),
            [3334, 3333, 3333]
        );
        assert.equal(res.reduce((acc, r) => acc + r.monto_centavos, 0), 10000);
    });

    it("divide por porcentaje con metodo de mayores restos (Hamilton)", () => {
        const res = dividirMontoEnCentavos({
            monto_centavos: 10000,
            tipo_division: "porcentaje",
            participantes: [
                { fk_id_participante: "a", porcentaje: "33.34" },
                { fk_id_participante: "b", porcentaje: "33.33" },
                { fk_id_participante: "c", porcentaje: "33.33" }
            ]
        });
        assert.equal(res.reduce((acc, r) => acc + r.monto_centavos, 0), 10000);
        assert.deepEqual(res.map((r) => r.monto_centavos), [3334, 3333, 3333]);
    });

    it("divide por partes y por montos exactos", () => {
        const porPartes = dividirMontoEnCentavos({
            monto_centavos: 10000,
            tipo_division: "partes",
            participantes: [
                { fk_id_participante: "a", partes: 2 },
                { fk_id_participante: "b", partes: 1 }
            ]
        });
        assert.deepEqual(porPartes.map((r) => r.monto_centavos), [6667, 3333]);

        const exacta = dividirMontoEnCentavos({
            monto_centavos: 5000,
            tipo_division: "exacta",
            participantes: [
                { fk_id_participante: "a", monto: "35,00" },
                { fk_id_participante: "b", monto: "15,00" }
            ]
        });
        assert.deepEqual(exacta.map((r) => r.monto_centavos), [3500, 1500]);

        assert.throws(() => dividirMontoEnCentavos({
            monto_centavos: 5000,
            tipo_division: "exacta",
            participantes: [
                { fk_id_participante: "a", monto: "30" },
                { fk_id_participante: "b", monto: "10" }
            ]
        }));
    });

    it("aplica pagos parciales, ignora anulados y separa ARS y USD sin conversion", () => {
        const participantes = [
            { _id: "ana", nombre: "Ana" },
            { _id: "beto", nombre: "Beto" }
        ];
        const gastos = [
            {
                moneda: "ARS",
                monto_centavos: 100000,
                fk_id_pagador: "ana",
                participantes: [
                    { fk_id_participante: "ana", monto_centavos: 50000 },
                    { fk_id_participante: "beto", monto_centavos: 50000 }
                ]
            },
            {
                moneda: "USD",
                monto_centavos: 20000,
                fk_id_pagador: "beto",
                participantes: [
                    { fk_id_participante: "ana", monto_centavos: 10000 },
                    { fk_id_participante: "beto", monto_centavos: 10000 }
                ]
            }
        ];
        const pagos = [
            { moneda: "ARS", monto_centavos: 20000, fk_id_pagador: "beto", fk_id_receptor: "ana", anulado: false },
            { moneda: "ARS", monto_centavos: 30000, fk_id_pagador: "beto", fk_id_receptor: "ana", anulado: true }
        ];

        const ars = calcularSaldosYTransferencias({ participantes, gastos, pagos, moneda: "ARS" });
        const usd = calcularSaldosYTransferencias({ participantes, gastos, pagos, moneda: "USD" });

        assert.equal(ars.balances.find((b) => b.persona._id === "ana").balance_centavos, 30000);
        assert.equal(ars.balances.find((b) => b.persona._id === "beto").balance_centavos, -30000);
        assert.equal(usd.balances.find((b) => b.persona._id === "beto").balance_centavos, 10000);
        assert.equal(usd.balances.find((b) => b.persona._id === "ana").balance_centavos, -10000);
    });
});
