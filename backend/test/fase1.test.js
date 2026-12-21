import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    TIPOS_ESPACIO,
    generarTokenInvitacion,
    hashearTokenInvitacion,
    normalizarCategorias,
    puedeAdministrarEspacio,
    sugerenciasParaTipo,
    validarFechaOpcional,
    validarRolEspacio,
    validarTipoEspacio
} from "../src/utils/espacios.utils.js";

describe("Fase 1 - Espacios y Participantes", () => {
    it("incluye los 5 tipos de espacio esperados con sugerencias", () => {
        assert.deepEqual(TIPOS_ESPACIO, ["viaje", "evento", "convivencia", "compra", "otro"]);
        for (const tipo of TIPOS_ESPACIO) {
            const sug = sugerenciasParaTipo(tipo);
            assert.ok(sug.listas.length > 0, `Debe sugerir listas para ${tipo}`);
            assert.ok(sug.categorias_gasto.length > 0, `Debe sugerir categorias para ${tipo}`);
        }
    });

    it("valida tipo de espacio y rol", () => {
        assert.doesNotThrow(() => validarTipoEspacio("convivencia"));
        assert.throws(() => validarTipoEspacio("invalido"));
        assert.doesNotThrow(() => validarRolEspacio("organizador"));
        assert.doesNotThrow(() => validarRolEspacio("participante"));
        assert.throws(() => validarRolEspacio("admin"));
    });

    it("normaliza categorias deduplicando sin distinguir mayusculas", () => {
        const cats = normalizarCategorias(["Alquiler", " alquiler ", "Luz", ""], "convivencia");
        assert.deepEqual(cats, ["Alquiler", "Luz"]);
    });

    it("usa fechas opcionales correctamente", () => {
        assert.equal(validarFechaOpcional("", "fecha_inicio"), null);
        assert.equal(validarFechaOpcional(null, "fecha_inicio"), null);
        assert.ok(validarFechaOpcional("2027-01-10", "fecha_inicio") instanceof Date);
        assert.throws(() => validarFechaOpcional("no-es-fecha", "fecha_inicio"));
    });

    it("genera tokens de invitacion unicos y hashes deterministas", () => {
        const t1 = generarTokenInvitacion();
        const t2 = generarTokenInvitacion();
        assert.notEqual(t1, t2);
        assert.equal(hashearTokenInvitacion(t1), hashearTokenInvitacion(t1));
        assert.notEqual(hashearTokenInvitacion(t1), t1);
    });

    it("solo un organizador activo puede administrar el espacio", () => {
        assert.equal(puedeAdministrarEspacio({ rol: "organizador", activo: true }), true);
        assert.equal(puedeAdministrarEspacio({ rol: "organizador", activo: false }), false);
        assert.equal(puedeAdministrarEspacio({ rol: "participante", activo: true }), false);
        assert.equal(puedeAdministrarEspacio(null), false);
    });
});
