import {
    actualizarListaPorId,
    crearLista,
    eliminarListaPorId,
    guardarLista,
    obtenerListaPobladaPorId,
    obtenerListaPorId,
    obtenerListasPorUsuario
} from "../repository/lista.repository.js";
import {
    obtenerOCrearResponsable,
    obtenerResponsablePorId
} from "../repository/responsableEvento.repository.js";
import { buscarUsuarioPorEmailInsensible } from "../repository/user.repository.js";
import ServerError from "../utils/serverError.utils.js";
import { esObjectIdValido, validarEmail, validarStringRequerido } from "../utils/validations.utils.js";
import {
    limpiarNombreResponsable,
    parsearItemConResponsables
} from "../utils/evento.utils.js";
import {
    calcularResumenLista,
    derivarTipoDesdeOpciones,
    etapasPorDefecto,
    mensajePermisoLista,
    normalizarItem,
    normalizarItems,
    resolverOpcionesLista,
    tienePermisoLista,
    serializarItem,
    serializarLista,
    validarNombreEtapa,
    validarPermisoLista,
    validarTipoLista
} from "../utils/listas.utils.js";

function esCreadorDeLista(lista, usuario_id) {
    const idCreador = lista.fk_id_creador?._id ?? lista.fk_id_creador;
    return String(idCreador) === String(usuario_id);
}

/* Busca la lista y verifica que el usuario tenga acceso y el permiso necesario para la accion.
   Acciones: "ver" | "agregar" | "editar" | "administrar".
   Devuelve { lista, rol } con el documento sin popular, listo para operar y guardar. */
async function obtenerListaConAcceso(lista_id, usuario_id, accion = "ver") {
    if (!esObjectIdValido(lista_id)) {
        throw new ServerError("El id de la lista no es válido", 400);
    }

    const lista = await obtenerListaPorId(lista_id);

    if (!lista) {
        throw new ServerError("Lista no encontrada", 404);
    }

    let rol = null;

    if (esCreadorDeLista(lista, usuario_id)) {
        rol = "creador";
    } else {
        const compartido = (lista.compartidos || []).find(
            (registro) => String(registro.fk_id_usuario?._id ?? registro.fk_id_usuario) === String(usuario_id)
        );

        if (compartido) {
            rol = compartido.permiso;
        }
    }

    if (!rol) {
        throw new ServerError("No tenés permiso para acceder a esta lista", 403);
    }

    if (!tienePermisoLista(rol, accion)) {
        throw new ServerError(mensajePermisoLista(accion), 403);
    }

    return { lista, rol };
}

/* Vuelve a leer la lista con creador, compartidos y responsables populados, y la serializa */
async function serializarListaParaUsuario(lista_id, usuario_id) {
    const listaPoblada = await obtenerListaPobladaPorId(lista_id);
    return serializarLista(listaPoblada, usuario_id);
}

/* Respuesta habitual de las operaciones sobre items: lista e item serializados y populados */
async function respuestaListaEItem(lista_id, item_id, usuario_id) {
    const lista = await serializarListaParaUsuario(lista_id, usuario_id);
    const item = (lista.items || []).find((itemLista) => String(itemLista._id) === String(item_id)) || null;

    return { lista, item };
}

function buscarItemEnLista(lista, item_id) {
    if (!esObjectIdValido(item_id)) {
        throw new ServerError("El id del ítem no es válido", 400);
    }

    const item = lista.items.find((itemLista) => String(itemLista._id) === String(item_id));

    if (!item) {
        throw new ServerError("Ítem no encontrado en la lista", 404);
    }

    return item;
}

function descripcionPermiso(permiso) {
    return permiso === "editar" ? "puede editar la lista y sus ítems" : "solo puede agregar ítems";
}

/* ---------- Helpers para listas de evento con responsables ---------- */

/* Resuelve las entradas de responsables a documentos de ResponsableEvento.
   Cada entrada puede ser:
   - un string: id existente (ObjectId valido que existe) o nombre (se busca o se crea)
   - un objeto { id } / { _id } / { fk_id_responsable }: responsable existente
   - un objeto { nombre }: nombre (se busca o se crea)
   Se deduplica por id conservando el orden de la primera aparicion. */
async function resolverResponsables(entradas) {
    if (!Array.isArray(entradas)) {
        throw new ServerError("responsables debe ser un arreglo", 400);
    }

    const responsablesPorId = new Map();

    for (const entrada of entradas) {
        let responsable = null;

        if (typeof entrada === "string") {
            const texto = entrada.trim();

            if (!texto) continue;

            if (esObjectIdValido(texto)) {
                responsable = await obtenerResponsablePorId(texto);
            }

            if (!responsable) {
                const resultado = await obtenerOCrearResponsable(texto);
                responsable = resultado.responsable;
            }
        } else if (entrada && typeof entrada === "object" && !Array.isArray(entrada)) {
            const id = entrada.id ?? entrada._id ?? entrada.fk_id_responsable;

            if (id !== undefined && id !== null && id !== "") {
                const idTexto = String(id);

                if (!esObjectIdValido(idTexto)) {
                    throw new ServerError("El id de un responsable no es válido", 400);
                }

                responsable = await obtenerResponsablePorId(idTexto);

                if (!responsable) {
                    throw new ServerError("Uno de los responsables indicados no existe", 404);
                }
            } else if (typeof entrada.nombre === "string") {
                const nombreLimpio = limpiarNombreResponsable(entrada.nombre);

                if (!nombreLimpio) {
                    throw new ServerError("El nombre de un responsable no puede estar vacío", 400);
                }

                const resultado = await obtenerOCrearResponsable(nombreLimpio);
                responsable = resultado.responsable;
            } else {
                throw new ServerError("Cada responsable debe indicar un id o un nombre", 400);
            }
        } else {
            throw new ServerError("Cada responsable debe ser un texto o un objeto con id o nombre", 400);
        }

        if (responsable) {
            responsablesPorId.set(String(responsable._id), responsable);
        }
    }

    return [...responsablesPorId.values()];
}

/* Arma las relaciones item-responsable (guardan el tildado por persona).
   Si el responsable ya estaba en el item, conserva su estado de llevado. */
function armarRelacionesResponsables(responsables, relacionesPrevias = []) {
    const previasPorId = new Map();

    (relacionesPrevias || []).forEach((relacion) => {
        const id = String(relacion.fk_id_responsable?._id ?? relacion.fk_id_responsable);
        previasPorId.set(id, relacion);
    });

    return responsables.map((responsable) => {
        const previa = previasPorId.get(String(responsable._id));
        const llevado = previa ? Boolean(previa.llevado) : false;

        return {
            fk_id_responsable: responsable._id,
            llevado,
            fecha_llevado: llevado ? (previa.fecha_llevado ?? null) : null
        };
    });
}

/* Reglas de estado de un item de lista de evento:
   - etapa_1 siempre queda completa: el item nace directamente en la etapa 2.
   - Con responsables: etapa_2 es true solo cuando TODOS los responsables marcaron llevado.
   - Sin responsables ("Sin asignar"): etapa_2 se maneja directamente sobre el item.
   - Si se quitan todos los responsables de un item que tenia, se resetea su estado. */
function sincronizarItemEvento(item, { responsablesCambiaron = false, habiaResponsables = false } = {}) {
    item.etapa_1 = true;

    if (item.responsables.length > 0) {
        const completo = item.responsables.every((relacion) => relacion.llevado);
        item.etapa_2 = completo;

        if (completo) {
            const fechas = item.responsables
                .map((relacion) => relacion.fecha_llevado)
                .filter(Boolean)
                .map((fecha) => new Date(fecha).getTime());
            item.fecha_etapa_2 = fechas.length ? new Date(Math.max(...fechas)) : new Date();
        } else {
            item.fecha_etapa_2 = null;
        }
    } else if (responsablesCambiaron && habiaResponsables) {
        item.etapa_2 = false;
        item.fecha_etapa_2 = null;
    }
}

/* Normaliza un item de lista de evento. Si no se envia el campo responsables,
   interpreta el alta rapida "Nombre (agus, Sofi)" creando los responsables que no existan. */
async function normalizarItemEvento(entrada, indice) {
    const base = normalizarItem(entrada, indice);
    let nombre = base.nombre;
    let entradasResponsables;

    if (entrada.responsables !== undefined) {
        entradasResponsables = entrada.responsables;
    } else {
        const parseado = parsearItemConResponsables(nombre);
        nombre = parseado.nombre;
        entradasResponsables = parseado.responsables;
    }

    const responsables = await resolverResponsables(entradasResponsables);

    return {
        ...base,
        nombre,
        etapa_1: true,
        etapa_2: false,
        fecha_etapa_1: null,
        fecha_etapa_2: null,
        responsables: armarRelacionesResponsables(responsables)
    };
}

class ListaController {
    async create(request, response) {
        const {
            titulo,
            descripcion,
            tipo: tipoBody,
            usar_segunda_etapa,
            usar_responsables,
            nombre_etapa_1,
            nombre_etapa_2,
            items
        } = request.body;

        if (!validarStringRequerido(titulo)) {
            throw new ServerError("El campo titulo es requerido", 400);
        }

        const tieneOpciones = typeof usar_segunda_etapa === "boolean" || typeof usar_responsables === "boolean";
        const tipo = tieneOpciones
            ? derivarTipoDesdeOpciones({
                usar_segunda_etapa: typeof usar_segunda_etapa === "boolean" ? usar_segunda_etapa : true,
                usar_responsables: Boolean(usar_responsables)
            })
            : (tipoBody || "general");

        validarTipoLista(tipo);

        const opcionesFinales = tieneOpciones
            ? {
                usar_segunda_etapa: typeof usar_segunda_etapa === "boolean" ? usar_segunda_etapa : true,
                usar_responsables: Boolean(usar_responsables)
            }
            : resolverOpcionesLista({ tipo });

        if (descripcion !== undefined && typeof descripcion !== "string") {
            throw new ServerError("El campo descripcion debe ser texto", 400);
        }

        const etapas = etapasPorDefecto(tipo);

        if (nombre_etapa_1 !== undefined) {
            etapas.nombre_etapa_1 = validarNombreEtapa(nombre_etapa_1, "nombre_etapa_1");
        }

        if (nombre_etapa_2 !== undefined) {
            etapas.nombre_etapa_2 = validarNombreEtapa(nombre_etapa_2, "nombre_etapa_2");
        }

        let itemsNormalizados;

        if (items === undefined) {
            itemsNormalizados = [];
        } else {
            if (!Array.isArray(items)) {
                throw new ServerError("items debe ser un arreglo", 400);
            }

            itemsNormalizados = [];

            for (let indice = 0; indice < items.length; indice++) {
                const entrada = items[indice];

                if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
                    throw new ServerError(`El ítem ${indice + 1} no tiene un formato válido`, 400);
                }

                if (tipo === "evento" || opcionesFinales.usar_responsables || entrada.responsables !== undefined) {
                    itemsNormalizados.push(await normalizarItemEvento(entrada, indice));
                } else {
                    const parseado = parsearItemConResponsables(entrada.nombre || "");
                    if (parseado.responsables.length > 0) {
                        itemsNormalizados.push(await normalizarItemEvento(entrada, indice));
                    } else {
                        itemsNormalizados.push(normalizarItem(entrada, indice));
                    }
                }
            }
        }

        const lista = await crearLista({
            titulo: titulo.trim(),
            descripcion: typeof descripcion === "string" ? descripcion.trim() : "",
            tipo,
            ...opcionesFinales,
            ...etapas,
            items: itemsNormalizados,
            fk_id_creador: request.user.id
        });

        return response.status(201).json({
            ok: true,
            message: "Lista creada correctamente",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    async getAll(request, response) {
        const { tipo, buscar, estado } = request.query;

        if (tipo !== undefined && tipo !== "") {
            validarTipoLista(tipo);
        }

        if (estado !== undefined && estado !== "" && !["pendiente", "en_proceso", "completada"].includes(estado)) {
            throw new ServerError("estado debe ser 'pendiente', 'en_proceso' o 'completada'", 400);
        }

        let todasListas = await obtenerListasPorUsuario(request.user.id);
        const total_sin_filtro = todasListas.length;
        let listas = todasListas;

        if (tipo) {
            listas = listas.filter((lista) => lista.tipo === tipo);
        }

        if (validarStringRequerido(buscar)) {
            const texto = buscar.trim().toLowerCase();
            listas = listas.filter((lista) =>
                lista.titulo.toLowerCase().includes(texto) ||
                (lista.descripcion || "").toLowerCase().includes(texto)
            );
        }

        let listasSerializadas = listas.map((lista) => serializarLista(lista, request.user.id));

        if (estado) {
            listasSerializadas = listasSerializadas.filter((lista) => {
                const esEvento = lista.tipo === "evento";
                /* En listas normales el avance de la vista "Comprar" no cuenta los ítems cargados directo. */
                const hechos = esEvento ? lista.resumen.etapa_2_completos : lista.resumen.comprados;

                if (estado === "pendiente") return hechos === 0;
                if (estado === "completada") return lista.resumen.completada;
                return hechos > 0 && !lista.resumen.completada;
            });
        }

        return response.status(200).json({
            ok: true,
            message: "Listas obtenidas correctamente",
            data: {
                listas: listasSerializadas,
                total_sin_filtro
            }
        });
    }

    async getById(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "ver");

        return response.status(200).json({
            ok: true,
            message: "Lista obtenida correctamente",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    /* Segunda instancia: items ya completados en la etapa 1, separados entre los que faltan cargar y los ya cargados.
       En listas de evento los items se devuelven con sus responsables normalizados. */
    async getParaCargar(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "ver");
        const esEvento = lista.tipo === "evento";
        const listaParaLeer = esEvento ? await obtenerListaPobladaPorId(lista._id) : lista;
        const mapearItem = (item) => (
            esEvento
                ? serializarItem(item)
                : (typeof item.toObject === "function" ? item.toObject() : { ...item })
        );

        const itemsParaCargar = listaParaLeer.items
            .filter((item) => item.etapa_1 && !item.etapa_2)
            .map(mapearItem);

        const itemsCargados = listaParaLeer.items
            .filter((item) => item.etapa_2)
            .map(mapearItem);

        return response.status(200).json({
            ok: true,
            message: "Lista para cargar obtenida correctamente",
            data: {
                lista_id: lista._id,
                titulo: lista.titulo,
                nombre_etapa_1: lista.nombre_etapa_1,
                nombre_etapa_2: lista.nombre_etapa_2,
                items_para_cargar: itemsParaCargar,
                items_cargados: itemsCargados,
                resumen: calcularResumenLista(lista)
            }
        });
    }

    async update(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const { titulo, descripcion, tipo, nombre_etapa_1, nombre_etapa_2 } = request.body;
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

        if (tipo !== undefined) {
            validarTipoLista(tipo);

            if ((lista.tipo === "evento") !== (tipo === "evento")) {
                throw new ServerError("No se puede convertir una lista normal en lista de evento ni viceversa", 400);
            }

            datos.tipo = tipo;
        }

        if (nombre_etapa_1 !== undefined) {
            datos.nombre_etapa_1 = validarNombreEtapa(nombre_etapa_1, "nombre_etapa_1");
        }

        if (nombre_etapa_2 !== undefined) {
            datos.nombre_etapa_2 = validarNombreEtapa(nombre_etapa_2, "nombre_etapa_2");
        }

        if (Object.keys(datos).length === 0) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        datos.fecha_actualizacion = new Date();

        await actualizarListaPorId(lista._id, datos);

        return response.status(200).json({
            ok: true,
            message: "Lista actualizada correctamente",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    async remove(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "administrar");
        await eliminarListaPorId(lista._id);

        return response.status(200).json({
            ok: true,
            message: "Lista eliminada correctamente"
        });
    }

    async addItem(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "agregar");
        const body = request.body || {};
        const { directo_a_cargar } = body;
        let itemNormalizado;

        if (directo_a_cargar !== undefined && typeof directo_a_cargar !== "boolean") {
            throw new ServerError("directo_a_cargar debe ser booleano", 400);
        }

        if (lista.tipo === "evento") {
            if (directo_a_cargar) {
                throw new ServerError("En las listas de evento todos los ítems van directo al checklist", 400);
            }
            itemNormalizado = await normalizarItemEvento(body, 0);
        } else {
            if (body.responsables !== undefined && Array.isArray(body.responsables) && body.responsables.length > 0) {
                const base = normalizarItem(body, 0);
                const respDocs = await resolverResponsables(body.responsables);
                itemNormalizado = {
                    ...base,
                    responsables: armarRelacionesResponsables(respDocs)
                };
            } else {
                const parseado = parsearItemConResponsables(body.nombre || "");
                if (parseado.responsables.length > 0) {
                    const base = normalizarItem({ ...body, nombre: parseado.nombre }, 0);
                    const respDocs = await resolverResponsables(parseado.responsables);
                    itemNormalizado = {
                        ...base,
                        responsables: armarRelacionesResponsables(respDocs)
                    };
                } else {
                    itemNormalizado = normalizarItem(body, 0);
                }
            }

            /* Ítem que ya está en casa: nace en la vista "Cargar" como pendiente,
               sin pasar por "Comprar"/"Preparar". */
            if (directo_a_cargar) {
                itemNormalizado.etapa_1 = true;
                itemNormalizado.etapa_2 = false;
                itemNormalizado.fecha_etapa_1 = null;
                itemNormalizado.fecha_etapa_2 = null;
                itemNormalizado.directo_a_cargar = true;
            }
        }

        lista.items.push(itemNormalizado);
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const itemCreado = lista.items[lista.items.length - 1];
        const { lista: listaSerializada, item: itemSerializado } = await respuestaListaEItem(
            lista._id,
            itemCreado._id,
            request.user.id
        );

        return response.status(201).json({
            ok: true,
            message: "Ítem agregado correctamente",
            data: {
                lista: listaSerializada,
                item: itemSerializado
            }
        });
    }

    async updateItem(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const item = buscarItemEnLista(lista, request.params.item_id);
        const body = request.body || {};
        const { nombre, cantidad, notas, responsables } = body;
        const esEvento = lista.tipo === "evento";
        let huboCambios = false;

        if (nombre !== undefined) {
            if (!validarStringRequerido(nombre)) {
                throw new ServerError("El nombre del ítem no puede estar vacío", 400);
            }
            item.nombre = nombre.trim();
            huboCambios = true;
        }

        if (cantidad !== undefined) {
            const numero = Number(cantidad);
            if (!Number.isFinite(numero) || numero <= 0) {
                throw new ServerError("La cantidad debe ser un número mayor a 0", 400);
            }
            item.cantidad = numero;
            huboCambios = true;
        }

        if (notas !== undefined) {
            if (notas !== null && typeof notas !== "string") {
                throw new ServerError("Las notas deben ser texto", 400);
            }
            item.notas = typeof notas === "string" ? notas.trim() : "";
            huboCambios = true;
        }

        let responsablesCambiaron = false;
        let habiaResponsables = false;

        if (responsables !== undefined) {
            habiaResponsables = (item.responsables || []).length > 0;
            const relacionesPrevias = [...(item.responsables || [])];
            const responsablesDocs = await resolverResponsables(responsables);
            item.responsables = armarRelacionesResponsables(responsablesDocs, relacionesPrevias);
            responsablesCambiaron = true;
            huboCambios = true;
        }

        if (!huboCambios) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        if (esEvento) {
            sincronizarItemEvento(item, { responsablesCambiaron, habiaResponsables });
        }

        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        const { lista: listaSerializada, item: itemSerializado } = await respuestaListaEItem(
            lista._id,
            item._id,
            request.user.id
        );

        return response.status(200).json({
            ok: true,
            message: "Ítem actualizado correctamente",
            data: {
                lista: listaSerializada,
                item: itemSerializado
            }
        });
    }

    async removeItem(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const item = buscarItemEnLista(lista, request.params.item_id);

        lista.items.pull(item._id);
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        return response.status(200).json({
            ok: true,
            message: "Ítem eliminado correctamente",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    /* Marca o desmarca un item.
       Listas normales (etapa 1 o 2):
       - Si se completa la etapa 2 sin la etapa 1, se completa automaticamente la etapa 1.
       - Si se desmarca la etapa 1, tambien se desmarca la etapa 2.
       Listas de evento (tildado por persona):
       - body: { responsable_id, valor? } marca el llevado de ese responsable.
       - Si el item no tiene responsables ("Sin asignar"), body: { valor? } marca el item. */
    async checkItem(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const item = buscarItemEnLista(lista, request.params.item_id);
        const { etapa, valor, responsable_id } = request.body || {};
        const ahora = new Date();

        if (valor !== undefined && typeof valor !== "boolean") {
            throw new ServerError("valor debe ser booleano", 400);
        }

        if (lista.tipo === "evento" || (responsable_id && (item.responsables || []).length > 0)) {
            if (item.responsables.length === 0) {
                if (responsable_id !== undefined && responsable_id !== null && responsable_id !== "") {
                    throw new ServerError("El ítem no tiene responsables asignados", 400);
                }

                const nuevoValor = valor === undefined ? !item.etapa_2 : valor;
                item.etapa_2 = nuevoValor;
                item.fecha_etapa_2 = nuevoValor ? (item.fecha_etapa_2 || ahora) : null;
            } else {
                if (!validarStringRequerido(responsable_id) || !esObjectIdValido(String(responsable_id))) {
                    throw new ServerError("Indicá un responsable válido para marcar el ítem", 400);
                }

                const relacion = item.responsables.find(
                    (registro) => String(registro.fk_id_responsable?._id ?? registro.fk_id_responsable) === String(responsable_id)
                );

                if (!relacion) {
                    throw new ServerError("El responsable indicado no está asignado a este ítem", 404);
                }

                const nuevoValor = valor === undefined ? !relacion.llevado : valor;
                relacion.llevado = nuevoValor;

                if (nuevoValor) {
                    if (!relacion.fecha_llevado) relacion.fecha_llevado = ahora;
                } else {
                    relacion.fecha_llevado = null;
                }

                sincronizarItemEvento(item);
            }

            lista.fecha_actualizacion = ahora;
            await guardarLista(lista);

            const { lista: listaSerializada, item: itemSerializado } = await respuestaListaEItem(
                lista._id,
                item._id,
                request.user.id
            );

            return response.status(200).json({
                ok: true,
                message: "Estado del ítem actualizado",
                data: {
                    lista: listaSerializada,
                    item: itemSerializado
                }
            });
        }

        const numeroEtapa = Number(etapa);

        if (![1, 2].includes(numeroEtapa)) {
            throw new ServerError("etapa debe ser 1 o 2", 400);
        }

        if (numeroEtapa === 1) {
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
        } else {
            const nuevoValor = valor === undefined ? !item.etapa_2 : valor;

            if (nuevoValor) {
                if (!item.etapa_1) {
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

        lista.fecha_actualizacion = ahora;
        await guardarLista(lista);

        const { lista: listaSerializada } = await respuestaListaEItem(
            lista._id,
            item._id,
            request.user.id
        );

        return response.status(200).json({
            ok: true,
            message: "Estado del ítem actualizado",
            data: {
                lista: listaSerializada,
                item: serializarItem(item)
            }
        });
    }

    /* Botón "Reutilizar": desmarca todos los items y conserva items y cantidades.
       Los items agregados directo a "Cargar" (ej: la carpa) no vuelven a "Comprar":
       quedan pendientes de cargar en la vista "Cargar".
       En listas de evento tambien desmarca el llevado de cada responsable. */
    async reiniciar(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");

        if (lista.tipo === "evento") {
            lista.items.forEach((item) => {
                item.etapa_1 = true;
                item.etapa_2 = false;
                item.fecha_etapa_1 = null;
                item.fecha_etapa_2 = null;
                (item.responsables || []).forEach((relacion) => {
                    relacion.llevado = false;
                    relacion.fecha_llevado = null;
                });
            });
        } else {
            lista.items.forEach((item) => {
                item.etapa_2 = false;
                item.fecha_etapa_2 = null;

                if (!item.directo_a_cargar) {
                    item.etapa_1 = false;
                    item.fecha_etapa_1 = null;
                }
            });
        }

        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        return response.status(200).json({
            ok: true,
            message: "Lista reutilizada correctamente",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    /* Opción "Cargar de nuevo": desmarca solo la etapa 2 (Cargado) para volver a
       controlar que no quede nada al volver del camping. No toca "Comprar"/"Preparar".
       En listas de evento desmarca el llevado de cada responsable. */
    async cargarDeNuevo(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");

        lista.items.forEach((item) => {
            item.etapa_2 = false;
            item.fecha_etapa_2 = null;

            if (lista.tipo === "evento") {
                (item.responsables || []).forEach((relacion) => {
                    relacion.llevado = false;
                    relacion.fecha_llevado = null;
                });
            }
        });

        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        return response.status(200).json({
            ok: true,
            message: "Se desmarcaron los ítems cargados",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    /* Lista los usuarios con los que se compartio la lista (solo creador) */
    async getCompartidos(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "administrar");
        const listaSerializada = await serializarListaParaUsuario(lista._id, request.user.id);

        return response.status(200).json({
            ok: true,
            message: "Compartidos obtenidos correctamente",
            data: {
                compartidos: listaSerializada.compartidos,
                lista: listaSerializada
            }
        });
    }

    /* Comparte la lista con otro usuario registrado (solo creador) */
    async addCompartido(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "administrar");
        const { email, permiso } = request.body || {};

        if (!validarStringRequerido(email) || !validarEmail(email)) {
            throw new ServerError("Ingresá un email válido del usuario con quien querés compartir la lista", 400);
        }

        validarPermisoLista(permiso);

        const usuario = await buscarUsuarioPorEmailInsensible(email);

        if (!usuario) {
            throw new ServerError("No existe un usuario registrado con ese email", 404);
        }

        if (esCreadorDeLista(lista, usuario._id)) {
            throw new ServerError("No podés compartir la lista con vos mismo", 400);
        }

        const yaCompartido = lista.compartidos.find(
            (registro) => String(registro.fk_id_usuario) === String(usuario._id)
        );

        if (yaCompartido) {
            throw new ServerError("La lista ya está compartida con ese usuario. Podés cambiarle el permiso desde la lista de compartidos.", 409);
        }

        lista.compartidos.push({
            fk_id_usuario: usuario._id,
            permiso
        });
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        return response.status(201).json({
            ok: true,
            message: `Lista compartida con ${usuario.nombre}: ${descripcionPermiso(permiso)}.`,
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    /* Cambia el permiso de un usuario con el que ya se compartio la lista (solo creador) */
    async updateCompartido(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "administrar");
        const { usuario_id } = request.params;
        const { permiso } = request.body || {};

        if (!esObjectIdValido(usuario_id)) {
            throw new ServerError("El id del usuario no es válido", 400);
        }

        validarPermisoLista(permiso);

        const compartido = lista.compartidos.find(
            (registro) => String(registro.fk_id_usuario) === String(usuario_id)
        );

        if (!compartido) {
            throw new ServerError("La lista no está compartida con ese usuario", 404);
        }

        compartido.permiso = permiso;
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        return response.status(200).json({
            ok: true,
            message: `Permiso actualizado: ahora ${descripcionPermiso(permiso)}.`,
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }

    /* Quita el acceso a un usuario con el que se compartio la lista (solo creador) */
    async removeCompartido(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "administrar");
        const { usuario_id } = request.params;

        if (!esObjectIdValido(usuario_id)) {
            throw new ServerError("El id del usuario no es válido", 400);
        }

        const indice = lista.compartidos.findIndex(
            (registro) => String(registro.fk_id_usuario) === String(usuario_id)
        );

        if (indice === -1) {
            throw new ServerError("La lista no está compartida con ese usuario", 404);
        }

        lista.compartidos.splice(indice, 1);
        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

        return response.status(200).json({
            ok: true,
            message: "Se quitó el acceso del usuario a la lista",
            data: {
                lista: await serializarListaParaUsuario(lista._id, request.user.id)
            }
        });
    }
}

const listaController = new ListaController();
export default listaController;
