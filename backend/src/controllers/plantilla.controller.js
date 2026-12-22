import { crearLista, obtenerListaPorId } from "../repository/lista.repository.js";
import {
    actualizarPlantillaPorId,
    crearPlantilla,
    eliminarPlantillaPorId,
    guardarPlantilla,
    incrementarVecesClonada,
    obtenerPlantillaPopuladaPorId,
    obtenerPlantillaPorId,
    obtenerPlantillas
} from "../repository/plantilla.repository.js";
import {
    actualizarSugerenciaPorId,
    crearSugerencia,
    eliminarSugerenciaPorId,
    eliminarSugerenciasPorPlantilla,
    obtenerSugerenciaPorId,
    obtenerSugerenciaPorIdYPlantilla,
    obtenerSugerenciasPorPlantilla
} from "../repository/sugerenciaPlantilla.repository.js";
import ServerError from "../utils/serverError.utils.js";
import { esObjectIdValido, escaparRegex, validarStringRequerido } from "../utils/validations.utils.js";
import {
    OPCIONES_LISTA_DEFECTO,
    derivarTipoDesdeOpciones,
    etapasPorDefectoOpciones,
    normalizarItems,
    opcionesDesdeBody,
    resolverOpciones,
    serializarLista,
    serializarPlantilla,
    validarNombreEtapa,
    validarTipoPlantilla
} from "../utils/listas.utils.js";

function parsearBooleanoQuery(valor, campo) {
    if (valor === undefined || valor === "") return undefined;
    if (valor === true || valor === "true") return true;
    if (valor === false || valor === "false") return false;
    throw new ServerError(`${campo} debe ser 'true' o 'false'`, 400);
}

async function obtenerPlantillaODar404(plantilla_id, { popular = false } = {}) {
    if (!esObjectIdValido(plantilla_id)) {
        throw new ServerError("El id de la plantilla no es válido", 400);
    }

    const plantilla = popular
        ? await obtenerPlantillaPopuladaPorId(plantilla_id)
        : await obtenerPlantillaPorId(plantilla_id);

    if (!plantilla) {
        throw new ServerError("Plantilla no encontrada", 404);
    }

    return plantilla;
}

function esCreadorDePlantilla(plantilla, usuario_id) {
    const idCreador = plantilla.fk_id_creador?._id ?? plantilla.fk_id_creador;
    return String(idCreador) === String(usuario_id);
}

/* Crea una plantilla a partir de una lista propia del usuario.
   Los overrides permiten cambiar titulo, descripcion, etc. al momento de guardar. */
async function crearPlantillaDesdeLista(lista_id, usuario_id, overrides = {}) {
    if (!esObjectIdValido(lista_id)) {
        throw new ServerError("El id de la lista no es válido", 400);
    }

    const lista = await obtenerListaPorId(lista_id);

    if (!lista) {
        throw new ServerError("Lista no encontrada", 404);
    }

    if (String(lista.fk_id_creador) !== String(usuario_id)) {
        throw new ServerError("No tenés permiso para usar esta lista", 403);
    }

    const opcionesLista = resolverOpciones(lista);
    const titulo = overrides.titulo !== undefined ? overrides.titulo : lista.titulo;

    if (!validarStringRequerido(titulo)) {
        throw new ServerError("El campo titulo es requerido", 400);
    }

    if (overrides.descripcion !== undefined && typeof overrides.descripcion !== "string") {
        throw new ServerError("El campo descripcion debe ser texto", 400);
    }

    const overridesParaOpciones = { ...overrides };

    if (
        overridesParaOpciones.tipo !== undefined &&
        overridesParaOpciones.tipo === derivarTipoDesdeOpciones(opcionesLista)
    ) {
        delete overridesParaOpciones.tipo;
    }

    const { opciones } = opcionesDesdeBody(overridesParaOpciones, opcionesLista);

    const nombre_etapa_1 = validarNombreEtapa(
        overrides.nombre_etapa_1 !== undefined ? overrides.nombre_etapa_1 : lista.nombre_etapa_1,
        "nombre_etapa_1"
    );
    const nombre_etapa_2 = validarNombreEtapa(
        overrides.nombre_etapa_2 !== undefined ? overrides.nombre_etapa_2 : lista.nombre_etapa_2,
        "nombre_etapa_2"
    );

    /* Se guardan los items sin responsables asignados para que sean reutilizables */
    const items = overrides.items !== undefined
        ? normalizarItems(overrides.items)
        : lista.items.map((item) => ({
            nombre: item.nombre,
            cantidad: item.cantidad,
            notas: item.notas
        }));

    const plantilla = await crearPlantilla({
        titulo: titulo.trim(),
        descripcion: typeof overrides.descripcion === "string" ? overrides.descripcion.trim() : lista.descripcion,
        opciones,
        nombre_etapa_1,
        nombre_etapa_2,
        items,
        fk_id_creador: usuario_id
    });

    return serializarPlantilla(await obtenerPlantillaPopuladaPorId(plantilla._id));
}

class PlantillaController {
    /* POST /api/plantillas
       - Si viene lista_id: crea la plantilla con el contenido de esa lista propia.
       - Si no: crea la plantilla desde cero con titulo e items. */
    async create(request, response) {
        const body = request.body || {};
        const { lista_id, titulo, descripcion, nombre_etapa_1, nombre_etapa_2, items } = body;

        if (lista_id !== undefined && lista_id !== null && lista_id !== "") {
            const plantilla = await crearPlantillaDesdeLista(lista_id, request.user.id, body);

            return response.status(201).json({
                ok: true,
                message: "Plantilla creada a partir de la lista correctamente",
                data: { plantilla }
            });
        }

        if (!validarStringRequerido(titulo)) {
            throw new ServerError("El campo titulo es requerido", 400);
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

        const itemsNormalizados = items === undefined ? [] : normalizarItems(items);

        const plantilla = await crearPlantilla({
            titulo: titulo.trim(),
            descripcion: typeof descripcion === "string" ? descripcion.trim() : "",
            opciones,
            ...etapas,
            items: itemsNormalizados,
            fk_id_creador: request.user.id
        });

        const plantillaPopulada = await obtenerPlantillaPopuladaPorId(plantilla._id);

        return response.status(201).json({
            ok: true,
            message: "Plantilla creada correctamente",
            data: { plantilla: serializarPlantilla(plantillaPopulada) }
        });
    }

    /* POST /api/listas/:lista_id/guardar-como-plantilla */
    async createFromLista(request, response) {
        const plantilla = await crearPlantillaDesdeLista(request.params.lista_id, request.user.id, request.body || {});

        return response.status(201).json({
            ok: true,
            message: "Lista guardada como plantilla correctamente",
            data: { plantilla }
        });
    }

    async getAll(request, response) {
        const { buscar, tipo, cargar, responsables } = request.query;
        const filtro = {};

        if (tipo !== undefined && tipo !== "") {
            validarTipoPlantilla(tipo);
        }

        const filtroCargar = parsearBooleanoQuery(cargar, "cargar");
        const filtroResponsables = parsearBooleanoQuery(responsables, "responsables");

        if (validarStringRequerido(buscar)) {
            const regex = new RegExp(escaparRegex(buscar.trim()), "i");
            filtro.$or = [{ titulo: regex }, { descripcion: regex }];
        }

        let plantillas = await obtenerPlantillas(filtro);

        if (tipo) {
            plantillas = plantillas.filter((plantilla) => derivarTipoDesdeOpciones(resolverOpciones(plantilla)) === tipo);
        }

        if (filtroCargar !== undefined) {
            plantillas = plantillas.filter((plantilla) => resolverOpciones(plantilla).cargar === filtroCargar);
        }

        if (filtroResponsables !== undefined) {
            plantillas = plantillas.filter((plantilla) => resolverOpciones(plantilla).responsables === filtroResponsables);
        }

        return response.status(200).json({
            ok: true,
            message: "Plantillas obtenidas correctamente",
            data: { plantillas: plantillas.map(serializarPlantilla) }
        });
    }

    async getById(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id, { popular: true });

        return response.status(200).json({
            ok: true,
            message: "Plantilla obtenida correctamente",
            data: { plantilla: serializarPlantilla(plantilla) }
        });
    }

    async update(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);

        if (!esCreadorDePlantilla(plantilla, request.user.id)) {
            throw new ServerError("Solo el creador puede editar esta plantilla", 403);
        }

        const body = request.body || {};
        const { titulo, descripcion, nombre_etapa_1, nombre_etapa_2, items } = body;
        const opcionesAnteriores = resolverOpciones(plantilla);
        const bodyParaOpciones = { ...body };

        if (bodyParaOpciones.tipo !== undefined && bodyParaOpciones.tipo === derivarTipoDesdeOpciones(opcionesAnteriores)) {
            delete bodyParaOpciones.tipo;
        }

        const { opciones: opcionesNuevas, huboCambios: huboCambiosOpciones } = opcionesDesdeBody(bodyParaOpciones, opcionesAnteriores);
        const datos = {};

        if (titulo !== undefined) {
            if (!validarStringRequerido(titulo)) {
                throw new ServerError("El campo titulo no puede estar vacío", 400);
            }
            datos.titulo = titulo.trim();
        }

        if (descripcion !== undefined) {
            if (typeof descripcion !== "string") {
                throw new ServerError("El campo descripcion debe ser texto", 400);
            }
            datos.descripcion = descripcion.trim();
        }

        if (huboCambiosOpciones) {
            datos.opciones = opcionesNuevas;
        }

        if (nombre_etapa_1 !== undefined) {
            datos.nombre_etapa_1 = validarNombreEtapa(nombre_etapa_1, "nombre_etapa_1");
        }

        if (nombre_etapa_2 !== undefined) {
            datos.nombre_etapa_2 = validarNombreEtapa(nombre_etapa_2, "nombre_etapa_2");
        }

        if (items !== undefined) {
            datos.items = normalizarItems(items);
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        datos.fecha_actualizacion = new Date();
        await actualizarPlantillaPorId(plantilla._id, datos);

        const plantillaActualizada = await obtenerPlantillaPopuladaPorId(plantilla._id);

        return response.status(200).json({
            ok: true,
            message: "Plantilla actualizada correctamente",
            data: { plantilla: serializarPlantilla(plantillaActualizada) }
        });
    }

    async remove(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);

        if (!esCreadorDePlantilla(plantilla, request.user.id)) {
            throw new ServerError("Solo el creador puede eliminar esta plantilla", 403);
        }

        await eliminarSugerenciasPorPlantilla(plantilla._id);
        await eliminarPlantillaPorId(plantilla._id);

        return response.status(200).json({
            ok: true,
            message: "Plantilla eliminada correctamente"
        });
    }

    /* Clona la plantilla en una lista nueva del usuario actual.
       La lista clonada es independiente: editarla no modifica la plantilla original. */
    async clonar(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);
        const { titulo, fk_id_espacio = null } = request.body || {};

        if (titulo !== undefined && !validarStringRequerido(titulo)) {
            throw new ServerError("El titulo debe ser un texto no vacío", 400);
        }

        if (fk_id_espacio !== null && fk_id_espacio !== "" && !esObjectIdValido(String(fk_id_espacio))) {
            throw new ServerError("fk_id_espacio no es un id válido", 400);
        }

        const opciones = resolverOpciones(plantilla);

        const lista = await crearLista({
            titulo: titulo !== undefined ? titulo.trim() : plantilla.titulo,
            descripcion: plantilla.descripcion,
            opciones,
            fk_id_espacio: fk_id_espacio || null,
            nombre_etapa_1: plantilla.nombre_etapa_1,
            nombre_etapa_2: plantilla.nombre_etapa_2,
            items: plantilla.items.map((item) => ({
                nombre: item.nombre,
                cantidad: item.cantidad,
                notas: item.notas,
                etapa_1: false,
                etapa_2: false,
                directo_a_cargar: false,
                responsables: []
            })),
            fk_id_creador: request.user.id,
            fk_id_plantilla_origen: plantilla._id
        });

        await incrementarVecesClonada(plantilla._id);

        return response.status(201).json({
            ok: true,
            message: "Plantilla clonada en una lista nueva correctamente",
            data: {
                lista: serializarLista(lista)
            }
        });
    }

    /* ---------- Sugerencias de cambios sobre una plantilla ---------- */

    async createSugerencia(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);

        if (esCreadorDePlantilla(plantilla, request.user.id)) {
            throw new ServerError("Sos el creador de esta plantilla: podés editarla directamente en lugar de sugerir cambios", 400);
        }

        const { comentario, titulo, descripcion, items } = request.body;
        const propuesta = {};

        if (titulo !== undefined) {
            if (!validarStringRequerido(titulo)) {
                throw new ServerError("El titulo propuesto debe ser un texto no vacío", 400);
            }
            propuesta.titulo = titulo.trim();
        }

        if (descripcion !== undefined) {
            if (typeof descripcion !== "string") {
                throw new ServerError("La descripcion propuesta debe ser texto", 400);
            }
            propuesta.descripcion = descripcion.trim();
        }

        if (items !== undefined) {
            propuesta.items = normalizarItems(items);
        }

        if (Object.keys(propuesta).length === 0) {
            throw new ServerError("La sugerencia debe proponer al menos un cambio en titulo, descripcion o items", 400);
        }

        if (comentario !== undefined && typeof comentario !== "string") {
            throw new ServerError("El comentario debe ser texto", 400);
        }

        const sugerencia = await crearSugerencia({
            fk_id_plantilla: plantilla._id,
            fk_id_usuario: request.user.id,
            comentario: typeof comentario === "string" ? comentario.trim() : "",
            propuesta
        });

        return response.status(201).json({
            ok: true,
            message: "Sugerencia enviada al creador de la plantilla",
            data: { sugerencia }
        });
    }

    /* El creador ve todas las sugerencias; los demas usuarios solo las propias */
    async getSugerencias(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);
        const esCreador = esCreadorDePlantilla(plantilla, request.user.id);
        const { estado } = request.query;
        const filtro = {};

        if (!esCreador) {
            filtro.fk_id_usuario = request.user.id;
        }

        if (estado !== undefined && estado !== "") {
            if (!["pendiente", "aceptada", "rechazada"].includes(estado)) {
                throw new ServerError("estado debe ser 'pendiente', 'aceptada' o 'rechazada'", 400);
            }
            filtro.estado = estado;
        }

        const sugerencias = await obtenerSugerenciasPorPlantilla(plantilla._id, filtro);

        return response.status(200).json({
            ok: true,
            message: "Sugerencias obtenidas correctamente",
            data: { sugerencias }
        });
    }

    async aceptarSugerencia(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);

        if (!esCreadorDePlantilla(plantilla, request.user.id)) {
            throw new ServerError("Solo el creador de la plantilla puede aceptar sugerencias", 403);
        }

        if (!esObjectIdValido(request.params.sugerencia_id)) {
            throw new ServerError("El id de la sugerencia no es válido", 400);
        }

        const sugerencia = await obtenerSugerenciaPorIdYPlantilla(request.params.sugerencia_id, plantilla._id);

        if (!sugerencia) {
            throw new ServerError("Sugerencia no encontrada", 404);
        }

        if (sugerencia.estado !== "pendiente") {
            throw new ServerError("La sugerencia ya fue respondida", 409);
        }

        const { respuesta } = request.body || {};

        if (respuesta !== undefined && typeof respuesta !== "string") {
            throw new ServerError("La respuesta debe ser texto", 400);
        }

        const propuesta = sugerencia.propuesta || {};

        if (propuesta.titulo !== undefined) {
            plantilla.titulo = propuesta.titulo;
        }

        if (propuesta.descripcion !== undefined) {
            plantilla.descripcion = propuesta.descripcion;
        }

        if (propuesta.items !== undefined) {
            plantilla.items = propuesta.items.map((item) => ({
                nombre: item.nombre,
                cantidad: item.cantidad,
                notas: item.notas
            }));
        }

        plantilla.fecha_actualizacion = new Date();
        await guardarPlantilla(plantilla);

        const sugerenciaActualizada = await actualizarSugerenciaPorId(sugerencia._id, {
            estado: "aceptada",
            respuesta: typeof respuesta === "string" ? respuesta.trim() : "",
            fecha_respuesta: new Date()
        });

        const plantillaActualizada = await obtenerPlantillaPopuladaPorId(plantilla._id);

        return response.status(200).json({
            ok: true,
            message: "Sugerencia aceptada y aplicada a la plantilla",
            data: {
                plantilla: serializarPlantilla(plantillaActualizada),
                sugerencia: sugerenciaActualizada
            }
        });
    }

    async rechazarSugerencia(request, response) {
        const plantilla = await obtenerPlantillaODar404(request.params.plantilla_id);

        if (!esCreadorDePlantilla(plantilla, request.user.id)) {
            throw new ServerError("Solo el creador de la plantilla puede rechazar sugerencias", 403);
        }

        if (!esObjectIdValido(request.params.sugerencia_id)) {
            throw new ServerError("El id de la sugerencia no es válido", 400);
        }

        const sugerencia = await obtenerSugerenciaPorIdYPlantilla(request.params.sugerencia_id, plantilla._id);

        if (!sugerencia) {
            throw new ServerError("Sugerencia no encontrada", 404);
        }

        if (sugerencia.estado !== "pendiente") {
            throw new ServerError("La sugerencia ya fue respondida", 409);
        }

        const { respuesta } = request.body || {};

        if (respuesta !== undefined && typeof respuesta !== "string") {
            throw new ServerError("La respuesta debe ser texto", 400);
        }

        const sugerenciaActualizada = await actualizarSugerenciaPorId(sugerencia._id, {
            estado: "rechazada",
            respuesta: typeof respuesta === "string" ? respuesta.trim() : "",
            fecha_respuesta: new Date()
        });

        return response.status(200).json({
            ok: true,
            message: "Sugerencia rechazada",
            data: { sugerencia: sugerenciaActualizada }
        });
    }

    /* El autor de una sugerencia pendiente puede retirarla */
    async eliminarSugerencia(request, response) {
        const { plantilla_id, sugerencia_id } = request.params;

        if (!esObjectIdValido(plantilla_id) || !esObjectIdValido(sugerencia_id)) {
            throw new ServerError("Los ids enviados no son válidos", 400);
        }

        const sugerencia = await obtenerSugerenciaPorId(sugerencia_id);

        if (!sugerencia || String(sugerencia.fk_id_plantilla) !== String(plantilla_id)) {
            throw new ServerError("Sugerencia no encontrada", 404);
        }

        const idAutor = sugerencia.fk_id_usuario?._id ?? sugerencia.fk_id_usuario;

        if (String(idAutor) !== String(request.user.id)) {
            throw new ServerError("Solo el autor puede retirar su sugerencia", 403);
        }

        if (sugerencia.estado !== "pendiente") {
            throw new ServerError("Solo se pueden retirar sugerencias pendientes", 409);
        }

        await eliminarSugerenciaPorId(sugerencia._id);

        return response.status(200).json({
            ok: true,
            message: "Sugerencia retirada correctamente"
        });
    }
}

const plantillaController = new PlantillaController();
export default plantillaController;
