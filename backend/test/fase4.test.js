import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calcularResumenMensualConArrastre } from "../src/controllers/recurrente.controller.js";
import { validarTipoPlantilla } from "../src/utils/listas.utils.js";

describe("Fase 4 - Recurrentes (Convivencia) y Plantillas", () => {
    it("arrastra lo no saldado al mes siguiente en el resumen mensual", () => {
        const participantes = [
            { _id: "ana", nombre: "Ana" },
            { _id: "beto", nombre: "Beto" }
        ];

        const gastos = [
            {
                periodo: "2026-11",
                moneda: "ARS",
                monto_centavos: 100000, // Ana paga $1000 alquiler nov
                fk_id_pagador: "ana",
                participantes: [
                    { fk_id_participante: "ana", monto_centavos: 50000 },
                    { fk_id_participante: "beto", monto_centavos: 50000 }
                ]
            },
            {
                periodo: "2026-12",
                moneda: "ARS",
                monto_centavos: 20000, // Beto paga $200 internet dic
                fk_id_pagador: "beto",
                participantes: [
                    { fk_id_participante: "ana", monto_centavos: 10000 },
                    { fk_id_participante: "beto", monto_centavos: 10000 }
                ]
            }
        ];

        const pagos = [
            // En noviembre Beto pago solo $200 de los $500 que debia -> arrastra -$300 a dic
            { periodo: "2026-11", moneda: "ARS", monto_centavos: 20000, fk_id_pagador: "beto", fk_id_receptor: "ana", anulado: false }
        ];

        const dic = calcularResumenMensualConArrastre({
            participantes,
            gastos,
            pagos,
            periodo: "2026-12",
            moneda: "ARS"
        });

        // Arrastre desde nov: Ana +30000, Beto -30000
        assert.equal(dic.saldo_arrastrado_por_persona.ana, 30000);
        assert.equal(dic.saldo_arrastrado_por_persona.beto, -30000);

        // Total del mes dic: $200 (solo gastos de dic)
        assert.equal(dic.total_mes_centavos, 20000);

        // Balance fin de dic: Ana +30000 - 10000 = +20000; Beto -30000 + 10000 = -20000
        const byId = Object.fromEntries(dic.balances.map((b) => [b.persona._id, b.balance_centavos]));
        assert.equal(byId.ana, 20000);
        assert.equal(byId.beto, -20000);
    });

    it("mantiene el arrastre mensual separado para ARS y USD", () => {
        const participantes = [
            { _id: "ana", nombre: "Ana" },
            { _id: "beto", nombre: "Beto" }
        ];
        const gastos = [
            {
                periodo: "2026-11",
                moneda: "USD",
                monto_centavos: 10000,
                fk_id_pagador: "ana",
                participantes: [
                    { fk_id_participante: "ana", monto_centavos: 5000 },
                    { fk_id_participante: "beto", monto_centavos: 5000 }
                ]
            }
        ];

        const ars = calcularResumenMensualConArrastre({ participantes, gastos, pagos: [], periodo: "2026-12", moneda: "ARS" });
        const usd = calcularResumenMensualConArrastre({ participantes, gastos, pagos: [], periodo: "2026-12", moneda: "USD" });

        assert.equal(ars.saldo_arrastrado_por_persona.ana, 0);
        assert.equal(usd.saldo_arrastrado_por_persona.ana, 5000);
        assert.equal(usd.saldo_arrastrado_por_persona.beto, -5000);
    });

    it("permite guardar como plantilla cualquier tipo de lista incluyendo listas con responsables", () => {
        assert.doesNotThrow(() => validarTipoPlantilla("compra"));
        assert.doesNotThrow(() => validarTipoPlantilla("general"));
        assert.doesNotThrow(() => validarTipoPlantilla("evento"));
        assert.throws(() => validarTipoPlantilla("otro"));
    });
});
