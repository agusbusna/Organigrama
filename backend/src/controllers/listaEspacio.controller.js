import {
    crearLista,
    eliminarListaPorId,
    guardarLista,
    obtenerListaPobladaPorId,
    obtenerListaPorId,
    obtenerListasPorEspacio
} from "../repository/lista.repository.js";
import { obtenerParticipantesPorEspacio } from "../repository/participanteEspacio.repository.js";
import ServerError from "../utils/serverError.utils.js";
import { esObjectIdValido, validarStringRequerido } from "../utils/validations.utils.js";
import { obtenerEspacioConAcceso } from "../utils/espacioAcceso.utils.js";
import {
    calcularResumenLista,
    derivarTipoDesdeOpciones,
    etapasPorDefecto,
    parsearLineasRapidas,
    resolverOpcionesLista,
    serializarItem
} from "../utils/listas.utils.js";
import {
    registrarCreadorListasSugeridas,
    registrarResumenListas
} from "./espacio.controller.js";

function serializarListaEspacio(lista, miParticipanteId) {
    const obj = typeof lista.toObject === "function" ? lista.toObject() : { ...lista };
    const opciones = resolverOpcionesLista(obj);
    const items = (obj.items || []).map(serializarItem);

    const miIdStr = miParticipanteId ? String(miParticipanteId) : null;
    const pendientes = items.filter((item) => !item.etapa_2).length;
    const asignadosAMi = miIdStr
        ? items.filter((item) =>
            (item.responsables || []).some(
                (r) => String(r.id_participante ?? r.id_responsable) === miIdStr && !r.llevado
            )
        ).length
        : 0;

    return {
        ...obj,
        ...opciones,
        items,
        resumen: {
            ...calcularResumenLista({ ...obj, items, ...opciones }),
            pendientes,
            asignados_a_mi: asignadosAMi
        }
    };
}

function resolverParticipantesDesdeEntradas(entradas, participantesEspacio) {
    if (!Array.isArray(entradas) || entradas.length === 0) return [];

    const porId = new Map(participantesEspacio.map((p) => [String(p._id), p]));
    const porNombre = new Map(
        participantesEspacio.map((p) => [p.nombre.trim().toLowerCase(), p])
    );

    const vistos = new Set();
    const resultado = [];

    for (const entrada of entradas) {
        let p = null;
        if (typeof entrada === "string") {
            const limpio = entrada.trim();
            if (porId.has(limpio)) p = porId.get(limpio);
            else if (porNombre.has(limpio.toLowerCase())) p = porNombre.get(limpio.toLowerCase());
        } else if (entrada && typeof entrada === "object") {
            const id = String(entrada.participante_id ?? entrada.id_participante ?? entrada._id ?? entrada.id ?? "");
            if (porId.has(id)) p = porId.get(id);
            else if (typeof entrada.nombre === "string") {
                p = porNombre.get(entrada.nombre.trim().toLowerCase()) || null;
            }
        }

        if (p && !vistos.has(String(p._id))) {
            vistos.add(String(p._id));
            resultado.push(p);
        }
    }

    return resultado;
}

function armarRelacionesParticipantes(participantes, previas = []) {
    const prevPorId = new Map();
    for (const rel of previas) {
        const id = String(rel.fk_id_participante?._id ?? rel.fk_id_participante ?? rel.fk_id_responsable ?? "");
        if (id) prevPorId.set(id, rel);
    }

    return participantes.map((p) => {
        const prev = prevPorId.get(String(p._id));
        const llevado = prev ? Boolean(prev.llevado) : false;
        return {
            fk_id_participante: p._id,
            fk_id_responsable: null,
            llevado,
            fecha_llevado: llevado ? (prev.fecha_llevado ?? null) : null
        };
    });
}

function sincronizarEstadoItem(item, { usar_segunda_etapa, usar_responsables }) {
    if (!usar_segunda_etapa) {
        item.etapa_1 = true;
    }

    if (usar_responsables && (item.responsables || []).length > 0) {
        const todosListos = item.responsables.every((r) => r.llevado);
        item.etapa_2 = todosListos;
        if (todosListos) {
            item.etapa_1 = true;
            item.fecha_etapa_2 = item.fecha_etapa_2 || new Date();
        } else {
            item.fecha_etapa_2 = null;
        }
    }
}

async function obtenerListaDelEspacio(espacio_id, lista_id) {
    if (!esObjectIdValido(String(lista_id ?? ""))) {
        throw new ServerError("El id de la lista no es válido", 400);
    }

    const lista = await obtenerListaPorId(lista_id);
    if (!lista || String(lista.fk_id_espacio) !== String(espacio_id)) {
        throw new ServerError("Lista no encontrada en este espacio", 404);
    }

    return lista;
}

/* Hooks registrados en espacio.controller.js */
registrarResumenListas(async (espacio_id, miParticipanteId) => {
    const listas = await obtenerListasPorEspacio(espacio_id);
    const miIdStr = miParticipanteId ? String(miParticipanteId) : null;
    let items_pendientes = 0;
    let items_asignados_a_mi = 0;

    for (const lista of listas) {
        for (const item of lista.items || []) {
            if (!item.etapa_2) items_pendientes += 1;
            if (
                miIdStr &&
                (item.responsables || []).some(
                    (r) => String(r.fk_id_participante?._id ?? r.fk_id_participante ?? "") === miIdStr && !r.llevado
                )
            ) {
                items_asignados_a_mi += 1;
            }
        }
    }

    return {
        cantidad_listas: listas.length,
        items_pendientes,
        items_asignados_a_mi
    };
});

registrarCreadorListasSugeridas(async (espacio, organizador, usuarioId, listasSugeridas) => {
    const creadas = [];

    for (const sug of listasSugeridas || []) {
        if (!sug || !validarStringRequerido(sug.titulo)) continue;

        const usar_segunda_etapa = Boolean(sug.usar_segunda_etapa);
        const usar_responsables = Boolean(sug.usar_responsables);
        const tipo = derivarTipoDesdeOpciones({ usar_segunda_etapa, usar_responsables });
        const etapas = etapasPorDefecto(tipo);

        const lista = await crearLista({
            titulo: sug.titulo.trim(),
            descripcion: typeof sug.descripcion === "string" ? sug.descripcion.trim() : "",
            fk_id_espacio: espacio._id,
            usar_segunda_etapa,
            usar_responsables,
            tipo,
            ...etapas,
            items: [],
            fk_id_creador: usuarioId
        });

        creadas.push(serializarListaEspacio(lista, organizador?._id));
    }

    return creadas;
});

class ListaEspacioController {
    async getAll(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );

        const listas = await obtenerListasPorEspacio(espacio._id);
        const serializadas = listas.map((l) => serializarListaEspacio(l, participante._id));

        return response.status(200).json({
            ok: true,
            message: "Listas del espacio obtenidas correctamente",
            data: { listas: serializadas }
        });
    }

    async create(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );

        const {
            titulo,
            descripcion = "",
            usar_segunda_etapa = true,
            usar_responsables = false,
            items_texto = "",
            items = []
        } = request.body || {};

        if (!validarStringRequerido(titulo)) {
            throw new ServerError("El título de la lista es requerido", 400);
        }

        const segundaEtapa = Boolean(usar_segunda_etapa);
        const conResponsables = Boolean(usar_responsables);
        const tipo = derivarTipoDesdeOpciones({
            usar_segunda_etapa: segundaEtapa,
            usar_responsables: conResponsables
        });
        const etapas = etapasPorDefecto(tipo);

        const participantesEspacio = conResponsables
            ? await obtenerParticipantesPorEspacio(espacio._id)
            : [];

        const entradas = typeof items_texto === "string" && items_texto.trim()
            ? parsearLineasRapidas(items_texto)
            : (Array.isArray(items) ? items : []);

        const itemsDocs = entradas
            .filter((e) => e && validarStringRequerido(e.nombre))
            .map((e) => {
                const respDocs = conResponsables
                    ? resolverParticipantesDesdeEntradas(e.responsables || [], participantesEspacio)
                    : [];

                return {
                    nombre: e.nombre.trim(),
                    cantidad: Number(e.cantidad) > 0 ? Number(e.cantidad) : 1,
                    cantidad_texto: typeof e.cantidad_texto === "string" ? e.cantidad_texto.trim() : "",
                    notas: typeof e.notas === "string" ? e.notas.trim() : "",
                    etapa_1: !segundaEtapa,
                    etapa_2: false,
                    responsables: armarRelacionesParticipantes(respDocs)
                };
            });

        const creadorId = request.actor.tipo === "usuario"
            ? request.actor.usuario_id
            : espacio.fk_id_creador;

        const lista = await crearLista({
            titulo: titulo.trim(),
            descripcion: typeof descripcion === "string" ? descripcion.trim() : "",
            fk_id_espacio: espacio._id,
            usar_segunda_etapa: segundaEtapa,
            usar_responsables: conResponsables,
            tipo,
            ...etapas,
            items: itemsDocs,
            fk_id_creador: creadorId
        });

        const poblada = await obtenerListaPobladaPorId(lista._id);

        return response.status(201).json({
            ok: true,
            message: "Lista creada correctamente",
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }

    async update(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const lista = await obtenerListaDelEspacio(espacio._id, request.params.lista_id);
        const { titulo, descripcion, usar_segunda_etapa, usar_responsables } = request.body || {};

        if (titulo !== undefined) {
            if (!validarStringRequerido(titulo)) {
                throw new ServerError("El título no puede estar vacío", 400);
            }
            lista.titulo = titulo.trim();
        }

        if (descripcion !== undefined) {
            lista.descripcion = typeof descripcion === "string" ? descripcion.trim() : "";
        }

        if (typeof usar_segunda_etapa === "boolean") {
            lista.usar_segunda_etapa = usar_segunda_etapa;
        }

        if (typeof usar_responsables === "boolean") {
            lista.usar_responsables = usar_responsables;
        }

        const opciones = resolverOpcionesLista(lista);
        lista.tipo = derivarTipoDesdeOpciones(opciones);
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const poblada = await obtenerListaPobladaPorId(lista._id);
        return response.status(200).json({
            ok: true,
            message: "Lista actualizada correctamente",
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }

    async remove(request, response) {
        const { espacio } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor,
            { soloOrganizador: true }
        );
        const lista = await obtenerListaDelEspacio(espacio._id, request.params.lista_id);
        await eliminarListaPorId(lista._id);

        return response.status(200).json({
            ok: true,
            message: "Lista eliminada correctamente"
        });
    }

    /* Carga rapida: uno o varios items (separados por salto de linea) */
    async addItems(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const lista = await obtenerListaDelEspacio(espacio._id, request.params.lista_id);
        const opciones = resolverOpcionesLista(lista);
        const participantesEspacio = opciones.usar_responsables
            ? await obtenerParticipantesPorEspacio(espacio._id)
            : [];

        const { nombre, cantidad, cantidad_texto = "", notas = "", responsables = [], texto_lote } = request.body || {};

        let entradas = [];
        if (typeof texto_lote === "string" && texto_lote.trim()) {
            entradas = parsearLineasRapidas(texto_lote);
        } else if (validarStringRequerido(nombre)) {
            entradas = [{ nombre: nombre.trim(), cantidad, cantidad_texto, notas, responsables }];
        } else {
            throw new ServerError("Escribí al menos un ítem para agregar", 400);
        }

        if (entradas.length === 0) {
            throw new ServerError("No se encontraron ítems válidos", 400);
        }

        for (const entrada of entradas) {
            if (!validarStringRequerido(entrada.nombre)) continue;

            const respIds = opciones.usar_responsables
                ? resolverParticipantesDesdeEntradas(
                    entrada.responsables?.length ? entrada.responsables : responsables,
                    participantesEspacio
                )
                : [];

            lista.items.push({
                nombre: entrada.nombre.trim(),
                cantidad: Number(entrada.cantidad) > 0 ? Number(entrada.cantidad) : 1,
                cantidad_texto: typeof entrada.cantidad_texto === "string" ? entrada.cantidad_texto.trim() : "",
                notas: typeof entrada.notas === "string" ? entrada.notas.trim() : "",
                etapa_1: !opciones.usar_segunda_etapa,
                etapa_2: false,
                responsables: armarRelacionesParticipantes(respIds)
            });
        }

        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const poblada = await obtenerListaPobladaPorId(lista._id);
        return response.status(201).json({
            ok: true,
            message: entradas.length === 1 ? "Ítem agregado" : `Se agregaron ${entradas.length} ítems`,
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }

    async updateItem(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const lista = await obtenerListaDelEspacio(espacio._id, request.params.lista_id);
        const opciones = resolverOpcionesLista(lista);
        const item = lista.items.id(request.params.item_id);

        if (!item) {
            throw new ServerError("Ítem no encontrado en la lista", 404);
        }

        const { nombre, cantidad, cantidad_texto, notas, responsables } = request.body || {};

        if (nombre !== undefined) {
            if (!validarStringRequerido(nombre)) {
                throw new ServerError("El nombre no puede estar vacío", 400);
            }
            item.nombre = nombre.trim();
        }

        if (cantidad !== undefined) {
            const n = Number(cantidad);
            if (!Number.isFinite(n) || n <= 0) {
                throw new ServerError("La cantidad debe ser mayor a 0", 400);
            }
            item.cantidad = n;
        }

        if (cantidad_texto !== undefined) {
            item.cantidad_texto = typeof cantidad_texto === "string" ? cantidad_texto.trim() : "";
        }

        if (notas !== undefined) {
            item.notas = typeof notas === "string" ? notas.trim() : "";
        }

        if (responsables !== undefined && opciones.usar_responsables) {
            const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id);
            const docs = resolverParticipantesDesdeEntradas(responsables, participantesEspacio);
            item.responsables = armarRelacionesParticipantes(docs, item.responsables || []);
            sincronizarEstadoItem(item, opciones);
        }

        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const poblada = await obtenerListaPobladaPorId(lista._id);
        return response.status(200).json({
            ok: true,
            message: "Ítem actualizado",
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }

    async removeItem(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const lista = await obtenerListaDelEspacio(espacio._id, request.params.lista_id);
        const item = lista.items.id(request.params.item_id);

        if (!item) {
            throw new ServerError("Ítem no encontrado en la lista", 404);
        }

        lista.items.pull(item._id);
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const poblada = await obtenerListaPobladaPorId(lista._id);
        return response.status(200).json({
            ok: true,
            message: "Ítem eliminado",
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }

    async checkItem(request, response) {
        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const lista = await obtenerListaDelEspacio(espacio._id, request.params.lista_id);
        const opciones = resolverOpcionesLista(lista);
        const item = lista.items.id(request.params.item_id);

        if (!item) {
            throw new ServerError("Ítem no encontrado en la lista", 404);
        }

        const { etapa, valor, participante_id } = request.body || {};
        const ahora = new Date();

        /* Tildado por responsable si tiene responsables asignados */
        if (opciones.usar_responsables && participante_id) {
            const rel = (item.responsables || []).find(
                (r) => String(r.fk_id_participante ?? r.fk_id_responsable) === String(participante_id)
            );
            if (!rel) {
                throw new ServerError("Ese participante no está asignado a este ítem", 404);
            }
            const nuevo = valor === undefined ? !rel.llevado : Boolean(valor);
            rel.llevado = nuevo;
            rel.fecha_llevado = nuevo ? ahora : null;
            sincronizarEstadoItem(item, opciones);
        } else if (!opciones.usar_segunda_etapa) {
            const nuevo = valor === undefined ? !item.etapa_2 : Boolean(valor);
            item.etapa_1 = true;
            item.etapa_2 = nuevo;
            item.fecha_etapa_2 = nuevo ? ahora : null;
        } else {
            const num = Number(etapa || 1);
            if (num === 1) {
                const nuevo = valor === undefined ? !item.etapa_1 : Boolean(valor);
                item.etapa_1 = nuevo;
                item.fecha_etapa_1 = nuevo ? ahora : null;
                if (!nuevo) {
                    item.etapa_2 = false;
                    item.fecha_etapa_2 = null;
                }
            } else {
                const nuevo = valor === undefined ? !item.etapa_2 : Boolean(valor);
                item.etapa_2 = nuevo;
                item.fecha_etapa_2 = nuevo ? ahora : null;
                if (nuevo && !item.etapa_1) {
                    item.etapa_1 = true;
                    item.fecha_etapa_1 = ahora;
                }
            }
        }

        lista.fecha_actualizacion = ahora;
        await guardarLista(lista);

        const poblada = await obtenerListaPobladaPorId(lista._id);
        return response.status(200).json({
            ok: true,
            message: "Estado actualizado",
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }

    async vincularListaExistente(request, response) {
        if (request.actor.tipo !== "usuario") {
            throw new ServerError("Solo usuarios con cuenta pueden mover listas existentes", 403);
        }

        const { espacio, participante } = await obtenerEspacioConAcceso(
            request.params.espacio_id,
            request.actor
        );
        const { lista_id } = request.body || {};

        if (!esObjectIdValido(String(lista_id ?? ""))) {
            throw new ServerError("lista_id no es válido", 400);
        }

        const lista = await obtenerListaPorId(lista_id);
        if (!lista) {
            throw new ServerError("Lista no encontrada", 404);
        }

        if (String(lista.fk_id_creador) !== String(request.actor.usuario_id)) {
            throw new ServerError("Solo el creador de la lista puede moverla a un espacio", 403);
        }

        lista.fk_id_espacio = espacio._id;
        const opciones = resolverOpcionesLista(lista);
        lista.usar_segunda_etapa = opciones.usar_segunda_etapa;
        lista.usar_responsables = opciones.usar_responsables;
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const poblada = await obtenerListaPobladaPorId(lista._id);
        return response.status(200).json({
            ok: true,
            message: "Lista movida al espacio",
            data: { lista: serializarListaEspacio(poblada, participante._id) }
        });
    }
}

const listaEspacioController = new ListaEspacioController();
export default listaEspacioController;
