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
import { parsearItemConResponsables } from "../utils/evento.utils.js";
import {
    OPCIONES_LISTA_DEFECTO,
    calcularResumenLista,
    derivarTipoDesdeOpciones,
    etapasPorDefectoOpciones,
    opcionesDesdeBody,
    parsearLineasRapidas,
    resolverOpciones,
    serializarItem,
    sincronizarItemResponsables,
    sincronizarItemsAlCambiarOpciones,
    validarNombreEtapa
} from "../utils/listas.utils.js";
import {
    registrarCreadorListasSugeridas,
    registrarResumenListas
} from "./espacio.controller.js";

function serializarListaEspacio(lista, miParticipanteId) {
    const obj = typeof lista.toObject === "function" ? lista.toObject() : { ...lista };
    const opciones = resolverOpciones(obj);
    const items = (obj.items || []).map(serializarItem);
    const {
        tipo: _tipo,
        usar_segunda_etapa: _usarSegundaEtapa,
        usar_responsables: _usarResponsables,
        ...resto
    } = obj;

    const miIdStr = miParticipanteId ? String(miParticipanteId) : null;
    const pendientes = items.filter((item) => !item.etapa_2).length;
    const asignadosAMi = miIdStr && opciones.responsables
        ? items.filter((item) =>
            (item.responsables || []).some(
                (r) => String(r.id_participante ?? r.id_responsable) === miIdStr && !r.llevado
            )
        ).length
        : 0;

    return {
        ...resto,
        opciones,
        items,
        resumen: {
            ...calcularResumenLista({ ...obj, items, opciones }),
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

function sincronizarEstadoItem(item, opciones, { responsablesCambiaron = false, habiaResponsables = false, fecha = new Date() } = {}) {
    if (!opciones.responsables) return;

    if ((item.responsables || []).length > 0) {
        sincronizarItemResponsables(item, { cargar: opciones.cargar, fecha });
    } else if (responsablesCambiaron && habiaResponsables) {
        item.etapa_2 = false;
        item.fecha_etapa_2 = null;
    }
}

function validarDirectoACargar(entrada, opciones) {
    if (entrada.directo_a_cargar !== undefined && typeof entrada.directo_a_cargar !== "boolean") {
        throw new ServerError("directo_a_cargar debe ser booleano", 400);
    }

    if (entrada.directo_a_cargar && !opciones.cargar) {
        throw new ServerError("La opción de agregar directo a Cargar requiere la etapa de carga activa", 400);
    }
}

function aplicarCheckDirecto(item, { etapa, valor, opciones, ahora }) {
    const numeroEtapa = etapa === undefined || etapa === null || etapa === "" ? 2 : Number(etapa);

    if (![1, 2].includes(numeroEtapa)) {
        throw new ServerError("etapa debe ser 1 o 2", 400);
    }

    if (numeroEtapa === 1) {
        if (!opciones.cargar) {
            throw new ServerError("La etapa de carga no está activa en esta lista", 400);
        }

        const nuevoValor = valor === undefined ? !item.etapa_1 : valor;

        if (nuevoValor) {
            if (!item.etapa_1) item.fecha_etapa_1 = ahora;
            item.etapa_1 = true;
        } else {
            item.etapa_1 = false;
            item.fecha_etapa_1 = null;
            item.etapa_2 = false;
            item.fecha_etapa_2 = null;
        }

        return;
    }

    const nuevoValor = valor === undefined ? !item.etapa_2 : valor;

    if (nuevoValor) {
        if (opciones.cargar && !item.etapa_1) {
            item.etapa_1 = true;
            item.fecha_etapa_1 = ahora;
        }

        if (!item.etapa_2) item.fecha_etapa_2 = ahora;
        item.etapa_2 = true;
    } else {
        item.etapa_2 = false;
        item.fecha_etapa_2 = null;
    }
}

function aplicarCheckEtapa1ConResponsables(item, { valor, ahora }) {
    const nuevoValor = valor === undefined ? !item.etapa_1 : valor;

    if (nuevoValor) {
        if (!item.etapa_1) item.fecha_etapa_1 = ahora;
        item.etapa_1 = true;
        sincronizarItemResponsables(item, { cargar: true, fecha: ahora });
    } else {
        item.etapa_1 = false;
        item.fecha_etapa_1 = null;
        item.etapa_2 = false;
        item.fecha_etapa_2 = null;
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
        const opciones = resolverOpciones(lista);

        for (const item of lista.items || []) {
            if (!item.etapa_2) items_pendientes += 1;
            if (
                opciones.responsables &&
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

        const opciones = resolverOpciones(sug);
        const etapas = etapasPorDefectoOpciones(opciones);

        const lista = await crearLista({
            titulo: sug.titulo.trim(),
            descripcion: typeof sug.descripcion === "string" ? sug.descripcion.trim() : "",
            fk_id_espacio: espacio._id,
            opciones,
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

        const body = request.body || {};
        const {
            titulo,
            descripcion = "",
            nombre_etapa_1,
            nombre_etapa_2,
            items_texto = "",
            items = []
        } = body;

        if (!validarStringRequerido(titulo)) {
            throw new ServerError("El título de la lista es requerido", 400);
        }

        if (descripcion !== undefined && typeof descripcion !== "string") {
            throw new ServerError("El campo descripcion debe ser texto", 400);
        }

        const { opciones } = opcionesDesdeBody(body, OPCIONES_LISTA_DEFECTO);
        const etapas = etapasPorDefectoOpciones(opciones);

        if (nombre_etapa_1 !== undefined) {
            etapas.nombre_etapa_1 = validarNombreEtapa(nombre_etapa_1, "nombre_etapa_1");
        }

        if (nombre_etapa_2 !== undefined) {
            etapas.nombre_etapa_2 = validarNombreEtapa(nombre_etapa_2, "nombre_etapa_2");
        }

        const participantesEspacio = opciones.responsables
            ? await obtenerParticipantesPorEspacio(espacio._id)
            : [];

        const entradas = typeof items_texto === "string" && items_texto.trim()
            ? parsearLineasRapidas(items_texto)
            : (Array.isArray(items) ? items : []);

        const itemsDocs = entradas
            .filter((e) => e && validarStringRequerido(e.nombre))
            .map((e) => {
                validarDirectoACargar(e, opciones);
                const directo = Boolean(e.directo_a_cargar);
                const respDocs = opciones.responsables
                    ? resolverParticipantesDesdeEntradas(e.responsables || [], participantesEspacio)
                    : [];

                return {
                    nombre: e.nombre.trim(),
                    cantidad: Number(e.cantidad) > 0 ? Number(e.cantidad) : 1,
                    cantidad_texto: typeof e.cantidad_texto === "string" ? e.cantidad_texto.trim() : "",
                    notas: typeof e.notas === "string" ? e.notas.trim() : "",
                    etapa_1: directo,
                    etapa_2: false,
                    fecha_etapa_1: null,
                    fecha_etapa_2: null,
                    directo_a_cargar: directo,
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
            opciones,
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
        const body = request.body || {};
        const { titulo, descripcion, nombre_etapa_1, nombre_etapa_2 } = body;
        const opcionesAnteriores = resolverOpciones(lista);
        const bodyParaOpciones = { ...body };

        if (bodyParaOpciones.tipo !== undefined && bodyParaOpciones.tipo === derivarTipoDesdeOpciones(opcionesAnteriores)) {
            delete bodyParaOpciones.tipo;
        }

        const { opciones: opcionesNuevas, huboCambios: huboCambiosOpciones } = opcionesDesdeBody(bodyParaOpciones, opcionesAnteriores);

        if (titulo !== undefined) {
            if (!validarStringRequerido(titulo)) {
                throw new ServerError("El título no puede estar vacío", 400);
            }
            lista.titulo = titulo.trim();
        }

        if (descripcion !== undefined) {
            lista.descripcion = typeof descripcion === "string" ? descripcion.trim() : "";
        }

        if (huboCambiosOpciones) {
            lista.opciones = opcionesNuevas;
            sincronizarItemsAlCambiarOpciones(lista.items, opcionesAnteriores, opcionesNuevas);
        }

        if (nombre_etapa_1 !== undefined) {
            lista.nombre_etapa_1 = validarNombreEtapa(nombre_etapa_1, "nombre_etapa_1");
        }

        if (nombre_etapa_2 !== undefined) {
            lista.nombre_etapa_2 = validarNombreEtapa(nombre_etapa_2, "nombre_etapa_2");
        }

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
        const opciones = resolverOpciones(lista);
        const participantesEspacio = opciones.responsables
            ? await obtenerParticipantesPorEspacio(espacio._id)
            : [];

        const body = request.body || {};
        const { nombre, cantidad, cantidad_texto = "", notas = "", responsables = [], texto_lote } = body;

        if (body.directo_a_cargar !== undefined && typeof body.directo_a_cargar !== "boolean") {
            throw new ServerError("directo_a_cargar debe ser booleano", 400);
        }

        if (body.directo_a_cargar && !opciones.cargar) {
            throw new ServerError("La opción de agregar directo a Cargar requiere la etapa de carga activa", 400);
        }

        let entradas = [];
        if (typeof texto_lote === "string" && texto_lote.trim()) {
            entradas = parsearLineasRapidas(texto_lote);
        } else if (validarStringRequerido(nombre)) {
            let nombreItem = nombre.trim();
            let responsablesItem = responsables;

            /* En el alta rapida individual tambien se acepta "Nombre (Ana, Beto)"
               cuando los responsables estan activos y no se eligieron a mano. */
            if (opciones.responsables && (!Array.isArray(responsables) || responsables.length === 0)) {
                const parseado = parsearItemConResponsables(nombreItem);
                nombreItem = parseado.nombre;
                if (parseado.responsables.length > 0) responsablesItem = parseado.responsables;
            }

            entradas = [{
                nombre: nombreItem,
                cantidad,
                cantidad_texto,
                notas,
                responsables: responsablesItem
            }];
        } else {
            throw new ServerError("Escribí al menos un ítem para agregar", 400);
        }

        if (entradas.length === 0) {
            throw new ServerError("No se encontraron ítems válidos", 400);
        }

        for (const entrada of entradas) {
            if (!validarStringRequerido(entrada.nombre)) continue;

            const respIds = opciones.responsables
                ? resolverParticipantesDesdeEntradas(
                    entrada.responsables?.length ? entrada.responsables : responsables,
                    participantesEspacio
                )
                : [];

            const directo = Boolean(body.directo_a_cargar);

            lista.items.push({
                nombre: entrada.nombre.trim(),
                cantidad: Number(entrada.cantidad) > 0 ? Number(entrada.cantidad) : 1,
                cantidad_texto: typeof entrada.cantidad_texto === "string" ? entrada.cantidad_texto.trim() : "",
                notas: typeof entrada.notas === "string" ? entrada.notas.trim() : "",
                etapa_1: directo,
                etapa_2: false,
                fecha_etapa_1: null,
                fecha_etapa_2: null,
                directo_a_cargar: directo,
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
        const opciones = resolverOpciones(lista);
        const item = lista.items.id(request.params.item_id);

        if (!item) {
            throw new ServerError("Ítem no encontrado en la lista", 404);
        }

        const { nombre, cantidad, cantidad_texto, notas, responsables } = request.body || {};

        if (!opciones.responsables && responsables !== undefined) {
            throw new ServerError("Los responsables solo se pueden asignar si la opción de responsables está activa", 400);
        }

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

        let responsablesCambiaron = false;
        let habiaResponsables = false;

        if (responsables !== undefined && opciones.responsables) {
            habiaResponsables = (item.responsables || []).length > 0;
            const participantesEspacio = await obtenerParticipantesPorEspacio(espacio._id);
            const docs = resolverParticipantesDesdeEntradas(responsables, participantesEspacio);
            item.responsables = armarRelacionesParticipantes(docs, item.responsables || []);
            responsablesCambiaron = true;
        }

        if (opciones.responsables) {
            sincronizarEstadoItem(item, opciones, { responsablesCambiaron, habiaResponsables });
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
        const opciones = resolverOpciones(lista);
        const item = lista.items.id(request.params.item_id);

        if (!item) {
            throw new ServerError("Ítem no encontrado en la lista", 404);
        }

        const { etapa, valor, participante_id } = request.body || {};
        const ahora = new Date();
        const hayParticipanteId = participante_id !== undefined && participante_id !== null && participante_id !== "";

        if (valor !== undefined && typeof valor !== "boolean") {
            throw new ServerError("valor debe ser booleano", 400);
        }

        if (opciones.responsables) {
            if ((item.responsables || []).length > 0) {
                if (hayParticipanteId) {
                    const rel = item.responsables.find(
                        (r) => String(r.fk_id_participante?._id ?? r.fk_id_participante ?? r.fk_id_responsable) === String(participante_id)
                    );

                    if (!rel) {
                        throw new ServerError("Ese participante no está asignado a este ítem", 404);
                    }

                    const nuevo = valor === undefined ? !rel.llevado : valor;
                    rel.llevado = nuevo;
                    rel.fecha_llevado = nuevo ? ahora : null;
                    sincronizarItemResponsables(item, { cargar: opciones.cargar, fecha: ahora });
                } else if (Number(etapa) === 1) {
                    if (!opciones.cargar) {
                        throw new ServerError("La etapa de carga no está activa en esta lista", 400);
                    }

                    aplicarCheckEtapa1ConResponsables(item, { valor, ahora });
                } else {
                    throw new ServerError("Indicá un participante válido para marcar el ítem", 400);
                }
            } else {
                if (hayParticipanteId) {
                    throw new ServerError("El ítem no tiene responsables asignados", 400);
                }

                aplicarCheckDirecto(item, { etapa, valor, opciones, ahora });
            }
        } else {
            if (hayParticipanteId) {
                throw new ServerError("Los responsables no están activos en esta lista", 400);
            }

            aplicarCheckDirecto(item, { etapa, valor, opciones, ahora });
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
        lista.opciones = resolverOpciones(lista);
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
