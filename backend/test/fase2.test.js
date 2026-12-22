import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    calcularResumenLista,
    derivarTipoDesdeOpciones,
    opcionesDesdeBody,
    parsearLineasRapidas,
    resolverOpciones,
    resolverOpcionesLista,
    serializarItem,
    serializarLista,
    serializarPlantilla,
    sincronizarItemsAlCambiarOpciones,
    sincronizarItemResponsables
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

    it("resuelve opciones canonicas con prioridad sobre campos legacy", () => {
        assert.deepEqual(resolverOpciones({}), { cargar: false, responsables: false });
        assert.deepEqual(resolverOpciones({ tipo: "compra" }), { cargar: true, responsables: false });
        assert.deepEqual(resolverOpciones({ tipo: "evento" }), { cargar: false, responsables: true });
        assert.deepEqual(
            resolverOpciones({ tipo: "evento", opciones: { cargar: true, responsables: true } }),
            { cargar: true, responsables: true }
        );
        assert.deepEqual(
            resolverOpciones({ usar_responsables: true }),
            { cargar: true, responsables: true }
        );
        assert.deepEqual(
            resolverOpciones({ opciones: { cargar: true } }),
            { cargar: true, responsables: false }
        );
    });

    it("lee opciones desde el body nuevo y desde los campos legacy", () => {
        assert.deepEqual(
            opcionesDesdeBody({ opciones: { cargar: true, responsables: true } }),
            { opciones: { cargar: true, responsables: true }, huboCambios: true }
        );
        assert.deepEqual(
            opcionesDesdeBody({ usar_segunda_etapa: false, usar_responsables: true }),
            { opciones: { cargar: false, responsables: true }, huboCambios: true }
        );
        assert.deepEqual(
            opcionesDesdeBody({ tipo: "compra" }),
            { opciones: { cargar: true, responsables: false }, huboCambios: true }
        );
        assert.deepEqual(
            opcionesDesdeBody({ titulo: "Solo titulo" }, { cargar: true, responsables: true }),
            { opciones: { cargar: true, responsables: true }, huboCambios: false }
        );
        assert.throws(() => opcionesDesdeBody({ opciones: { cargar: "si" } }));
    });

    it("serializa listas y plantillas con opciones y sin campos legacy", () => {
        const lista = serializarLista({
            _id: "lista1",
            titulo: "Compra",
            tipo: "compra",
            usar_segunda_etapa: true,
            usar_responsables: false,
            nombre_etapa_1: "Listo",
            nombre_etapa_2: "Cargado",
            fk_id_creador: "user1",
            items: []
        }, "user1");
        assert.deepEqual(lista.opciones, { cargar: true, responsables: false });
        assert.equal("tipo" in lista, false);
        assert.equal("usar_segunda_etapa" in lista, false);
        assert.equal("usar_responsables" in lista, false);

        const plantilla = serializarPlantilla({
            _id: "plantilla1",
            titulo: "Evento",
            tipo: "evento",
            nombre_etapa_1: "Listo",
            nombre_etapa_2: "Llevado",
            items: []
        });
        assert.deepEqual(plantilla.opciones, { cargar: false, responsables: true });
        assert.equal("tipo" in plantilla, false);
        assert.equal("usar_segunda_etapa" in plantilla, false);
        assert.equal("usar_responsables" in plantilla, false);
    });

    it("mantiene consistentes los checks al activar carga y responsables", () => {
        const directo = { directo_a_cargar: true, etapa_1: false, etapa_2: false };
        const comprado = { directo_a_cargar: false, etapa_1: true, etapa_2: false };
        const items = [directo, comprado];

        sincronizarItemsAlCambiarOpciones(
            items,
            { cargar: false, responsables: false },
            { cargar: true, responsables: false }
        );

        assert.equal(directo.etapa_1, true);
        assert.equal(comprado.etapa_1, true);

        const itemConResponsables = {
            etapa_1: true,
            etapa_2: false,
            responsables: [
                { llevado: true, fecha_llevado: new Date("2026-01-01") },
                { llevado: true, fecha_llevado: new Date("2026-01-02") }
            ]
        };

        sincronizarItemResponsables(itemConResponsables, { cargar: true });
        assert.equal(itemConResponsables.etapa_2, true);
        assert.equal(itemConResponsables.etapa_1, true);

        itemConResponsables.responsables[1].llevado = false;
        sincronizarItemResponsables(itemConResponsables, { cargar: true });
        assert.equal(itemConResponsables.etapa_2, false);
    });

    it("calcula el resumen de listas combinadas usando la etapa final", () => {
        const resumen = calcularResumenLista({
            opciones: { cargar: true, responsables: true },
            items: [
                { nombre: "A", etapa_1: true, etapa_2: true, directo_a_cargar: false },
                { nombre: "B", etapa_1: true, etapa_2: false, directo_a_cargar: false },
                { nombre: "C", etapa_1: false, etapa_2: false, directo_a_cargar: false }
            ]
        });

        assert.equal(resumen.total_comprar, 3);
        assert.equal(resumen.comprados, 2);
        assert.equal(resumen.total_cargar, 2);
        assert.equal(resumen.cargados, 1);
        assert.equal(resumen.completada, false);
    });
});
