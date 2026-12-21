import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    calcularResumenLista,
    derivarTipoDesdeOpciones,
    parsearLineasRapidas,
    resolverOpcionesLista,
    serializarItem
} from "../src/utils/listas.utils.js";

describe("Fase 2 - Listas con responsables", () => {
    it("deduce las dos opciones simples desde listas legacy", () => {
        assert.deepEqual(resolverOpcionesLista({ tipo: "compra" }), {
            usar_segunda_etapa: true,
            usar_responsables: false
        });
        assert.deepEqual(resolverOpcionesLista({ tipo: "evento" }), {
            usar_segunda_etapa: false,
            usar_responsables: true
        });
        assert.deepEqual(
            resolverOpcionesLista({ tipo: "general", usar_segunda_etapa: false, usar_responsables: true }),
            { usar_segunda_etapa: false, usar_responsables: true }
        );
    });

    it("deriva el tipo legacy desde las dos opciones simples", () => {
        assert.equal(derivarTipoDesdeOpciones({ usar_segunda_etapa: false, usar_responsables: true }), "evento");
        assert.equal(derivarTipoDesdeOpciones({ usar_segunda_etapa: true, usar_responsables: false }), "compra");
        assert.equal(derivarTipoDesdeOpciones({ usar_segunda_etapa: true, usar_responsables: true }), "compra");
        assert.equal(derivarTipoDesdeOpciones({ usar_segunda_etapa: false, usar_responsables: false }), "general");
    });

    it("parsea carga rapida multilinea con cantidad y responsables opcionales", () => {
        const items = parsearLineasRapidas("Leche\n2x Pan\n3 Bebida (Ana, Beto)\nCarpa (Caro)\n\n");
        assert.equal(items.length, 4);
        assert.deepEqual(items[0], { nombre: "Leche", cantidad: 1, cantidad_texto: "", responsables: [] });
        assert.deepEqual(items[1], { nombre: "Pan", cantidad: 2, cantidad_texto: "2", responsables: [] });
        assert.deepEqual(items[2], { nombre: "Bebida", cantidad: 3, cantidad_texto: "3", responsables: ["Ana", "Beto"] });
        assert.deepEqual(items[3], { nombre: "Carpa", cantidad: 1, cantidad_texto: "", responsables: ["Caro"] });
    });

    it("serializa responsables de Espacio (fk_id_participante) y legacy (fk_id_responsable)", () => {
        const item = serializarItem({
            nombre: "Carpa",
            responsables: [
                {
                    _id: "rel1",
                    fk_id_participante: { _id: "part1", nombre: "Ana", color: "#4f46e5" },
                    llevado: true
                },
                {
                    _id: "rel2",
                    fk_id_responsable: { _id: "resp1", nombre: "Beto", color: "#2563eb" },
                    llevado: false
                }
            ]
        });

        assert.equal(item.responsables[0].id_participante, "part1");
        assert.equal(item.responsables[0].nombre, "Ana");
        assert.equal(item.responsables[0].llevado, true);
        assert.equal(item.responsables[1].id_responsable, "resp1");
        assert.equal(item.responsables[1].nombre, "Beto");
    });

    it("calcula resumen con pendientes correctamente", () => {
        const resumen = calcularResumenLista({
            tipo: "compra",
            usar_segunda_etapa: true,
            items: [
                { nombre: "A", etapa_1: true, etapa_2: true, directo_a_cargar: false },
                { nombre: "B", etapa_1: true, etapa_2: false, directo_a_cargar: false },
                { nombre: "C", etapa_1: false, etapa_2: false, directo_a_cargar: false }
            ]
        });
        assert.equal(resumen.total_items, 3);
        assert.equal(resumen.pendientes, 2);
        assert.equal(resumen.completada, false);
    });
});
