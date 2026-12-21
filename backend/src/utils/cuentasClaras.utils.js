import ServerError from "./serverError.utils.js";
import { esObjectIdValido, redondear2 } from "./validations.utils.js";
import { buscarPersonaPorGrupoYUsuario } from "../repository/personaGrupo.repository.js";
import { obtenerGrupoPorId } from "../repository/grupoCuentasClaras.repository.js";

export const TIPOS_DIVISION = ["equitativa", "personalizada"];

/* Verifica que el grupo exista y que el usuario tenga acceso.
   - soloCreador: solo el creador del grupo puede continuar.
   - Si no es creador, debe estar vinculado como persona del grupo. */
export async function obtenerGrupoConAcceso(grupo_id, usuario_id, { soloCreador = false } = {}) {
    if (!esObjectIdValido(grupo_id)) {
        throw new ServerError("El id del grupo no es válido", 400);
    }

    const grupo = await obtenerGrupoPorId(grupo_id);

    if (!grupo) {
        throw new ServerError("Grupo no encontrado", 404);
    }

    const esCreador = String(grupo.fk_id_creador) === String(usuario_id);

    if (soloCreador) {
        if (!esCreador) {
            throw new ServerError("Solo el creador del grupo puede realizar esta acción", 403);
        }

        return { grupo, esCreador, personaVinculada: null };
    }

    const personaVinculada = await buscarPersonaPorGrupoYUsuario(grupo._id, usuario_id);

    if (!esCreador && !personaVinculada) {
        throw new ServerError("No tenés permiso para acceder a este grupo", 403);
    }

    return { grupo, esCreador, personaVinculada };
}

export function validarMonto(valor, campo = "monto") {
    let numero = NaN;

    if (typeof valor === "number") {
        numero = valor;
    } else if (typeof valor === "string" && valor.trim() !== "") {
        numero = Number(valor);
    }

    if (!Number.isFinite(numero) || numero <= 0) {
        throw new ServerError(`${campo} debe ser un número mayor a 0`, 400);
    }

    const redondeado = redondear2(numero);

    if (redondeado <= 0) {
        throw new ServerError(`${campo} debe ser mayor a 0`, 400);
    }

    return redondeado;
}

export function validarFecha(valor, campo = "fecha") {
    if (typeof valor !== "string" && !(valor instanceof Date)) {
        throw new ServerError(`${campo} debe ser una fecha válida`, 400);
    }

    const fecha = new Date(valor);

    if (Number.isNaN(fecha.getTime())) {
        throw new ServerError(`${campo} debe ser una fecha válida`, 400);
    }

    return fecha;
}

export function normalizarCategoria(valor) {
    if (valor === undefined || valor === null) {
        return "Otros";
    }

    if (typeof valor !== "string") {
        throw new ServerError("La categoría debe ser texto", 400);
    }

    const categoria = valor.trim();

    if (categoria === "") {
        return "Otros";
    }

    if (categoria.length > 60) {
        throw new ServerError("La categoría no puede superar los 60 caracteres", 400);
    }

    return categoria;
}

/* Arma el arreglo de participantes con el monto que le corresponde a cada uno.
   - equitativa: partes iguales (el residuo de centavos se suma al primer participante).
   - personalizada: cada elemento trae { persona_id, monto } y la suma debe ser igual al total. */
export function construirParticipantes({ monto, tipo_division = "equitativa", participantes, personasGrupo }) {
    const idsDelGrupo = new Set(personasGrupo.map((persona) => String(persona._id)));
    const montoCentavos = Math.round(monto * 100);

    if (tipo_division === "equitativa") {
        let ids;

        if (participantes === undefined || participantes === null) {
            ids = personasGrupo.map((persona) => String(persona._id));
        } else {
            if (!Array.isArray(participantes)) {
                throw new ServerError("participantes debe ser un arreglo de ids de personas", 400);
            }

            ids = participantes.map((participante) => {
                if (typeof participante === "string") return participante;
                if (participante && typeof participante === "object") {
                    return String(participante.persona_id ?? participante.fk_id_persona ?? participante._id ?? "");
                }
                return "";
            });
        }

        if (ids.length === 0) {
            throw new ServerError("El gasto debe tener al menos un participante", 400);
        }

        const idsUnicos = new Set();

        ids.forEach((id) => {
            if (!esObjectIdValido(id) || !idsDelGrupo.has(id)) {
                throw new ServerError("Todos los participantes deben ser personas que pertenezcan al grupo", 400);
            }
            if (idsUnicos.has(id)) {
                throw new ServerError("No se puede repetir una misma persona entre los participantes", 400);
            }
            idsUnicos.add(id);
        });

        const idsFinales = [...idsUnicos];
        const cantidad = idsFinales.length;
        const base = Math.floor(montoCentavos / cantidad);
        const residuo = montoCentavos - base * cantidad;

        return idsFinales.map((id, indice) => ({
            fk_id_persona: id,
            monto: (base + (indice === 0 ? residuo : 0)) / 100
        }));
    }

    if (tipo_division === "personalizada") {
        if (!Array.isArray(participantes) || participantes.length === 0) {
            throw new ServerError("En la división personalizada debés indicar los participantes y sus montos", 400);
        }

        const idsUnicos = new Set();
        const resultado = [];
        let sumaCentavos = 0;

        participantes.forEach((participante) => {
            if (!participante || typeof participante !== "object") {
                throw new ServerError("Cada participante debe tener persona_id y monto", 400);
            }

            const id = String(participante.persona_id ?? participante.fk_id_persona ?? "");

            if (!esObjectIdValido(id) || !idsDelGrupo.has(id)) {
                throw new ServerError("Todos los participantes deben ser personas que pertenezcan al grupo", 400);
            }

            if (idsUnicos.has(id)) {
                throw new ServerError("No se puede repetir una misma persona entre los participantes", 400);
            }

            idsUnicos.add(id);

            const montoParticipante = validarMonto(participante.monto, "El monto de cada participante");
            const centavos = Math.round(montoParticipante * 100);
            sumaCentavos += centavos;

            resultado.push({
                fk_id_persona: id,
                monto: centavos / 100
            });
        });

        if (sumaCentavos !== montoCentavos) {
            throw new ServerError(
                `La suma de los montos de los participantes (${(sumaCentavos / 100).toFixed(2)}) debe ser igual al monto del gasto (${monto.toFixed(2)})`,
                400
            );
        }

        return resultado;
    }

    throw new ServerError("tipo_division debe ser 'equitativa' o 'personalizada'", 400);
}
