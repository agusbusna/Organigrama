import {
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
    OPCIONES_LISTA_DEFECTO,
    calcularResumenLista,
    derivarTipoDesdeOpciones,
    etapasPorDefectoOpciones,
    mensajePermisoLista,
    normalizarItem,
    opcionesDesdeBody,
    resolverOpciones,
    serializarItem,
    serializarLista,
    sincronizarItemResponsables,
    sincronizarItemsAlCambiarOpciones,
    tienePermisoLista,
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

function parsearBooleanoQuery(valor, campo) {
    if (valor === undefined || valor === "") return undefined;
    if (valor === true || valor === "true") return true;
    if (valor === false || valor === "false") return false;
    throw new ServerError(`${campo} debe ser 'true' o 'false'`, 400);
}

/* ---------- Helpers para responsables de listas sueltas ---------- */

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

/* Aplica las reglas de estado a un item con responsables.
   - Si tiene responsables, etapa_2 se deriva de que TODOS hayan marcado llevado.
   - Si se quitaron todos los responsables, se resetea el check final. */
function sincronizarItemConResponsables(item, opciones, { responsablesCambiaron = false, habiaResponsables = false, fecha = new Date() } = {}) {
    if (item.responsables.length > 0) {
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

/* Normaliza un item nuevo segun las opciones de la lista.
   Si responsables esta activo y no se envia el campo responsables, interpreta
   el alta rapida "Nombre (agus, Sofi)" creando los responsables que no existan. */
async function normalizarItemNuevo(entrada, indice, opciones) {
    validarDirectoACargar(entrada, opciones);

    const base = normalizarItem(entrada, indice);
    let nombre = base.nombre;
    let relaciones = [];

    if (opciones.responsables) {
        let entradasResponsables;

        if (entrada.responsables !== undefined) {
            entradasResponsables = entrada.responsables;
        } else {
            const parseado = parsearItemConResponsables(nombre);
            nombre = parseado.nombre;
            entradasResponsables = parseado.responsables;
        }

        const responsables = await resolverResponsables(entradasResponsables);
        relaciones = armarRelacionesResponsables(responsables);
    }

    const directo = Boolean(entrada.directo_a_cargar);

    return {
        ...base,
        nombre,
        etapa_1: directo,
        etapa_2: false,
        fecha_etapa_1: null,
        fecha_etapa_2: null,
        directo_a_cargar: directo,
        responsables: relaciones
    };
}

/* Aplica un check directo sobre el item (sin responsables o con la opcion apagada).
   - etapa_1 solo se usa si la etapa de carga esta activa.
   - El check final es siempre etapa_2.
   - Marcar etapa_2 con etapa de carga activa completa automaticamente etapa_1.
   - Desmarcar etapa_1 desmarca etapa_2. */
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

/* Marca/desmarca el paso previo de un item que tiene responsables.
   El paso previo es por item (no por persona); el check final sigue dependiendo
   de que todos los responsables lo marquen. */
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

class ListaController {
    async create(request, response) {
        const body = request.body || {};
        const {
            titulo,
            descripcion,
            nombre_etapa_1,
            nombre_etapa_2,
            items
        } = body;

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

        let itemsNormalizados = [];

        if (items !== undefined) {
            if (!Array.isArray(items)) {
                throw new ServerError("items debe ser un arreglo", 400);
            }

            for (let indice = 0; indice < items.length; indice++) {
                const entrada = items[indice];

                if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
                    throw new ServerError(`El ítem ${indice + 1} no tiene un formato válido`, 400);
                }

                itemsNormalizados.push(await normalizarItemNuevo(entrada, indice, opciones));
            }
        }

        const lista = await crearLista({
            titulo: titulo.trim(),
            descripcion: typeof descripcion === "string" ? descripcion.trim() : "",
            opciones,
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
        const { tipo, buscar, estado, cargar, responsables } = request.query;

        if (tipo !== undefined && tipo !== "") {
            validarTipoLista(tipo);
        }

        if (estado !== undefined && estado !== "" && !["pendiente", "en_proceso", "completada"].includes(estado)) {
            throw new ServerError("estado debe ser 'pendiente', 'en_proceso' o 'completada'", 400);
        }

        const filtroCargar = parsearBooleanoQuery(cargar, "cargar");
        const filtroResponsables = parsearBooleanoQuery(responsables, "responsables");

        let todasListas = await obtenerListasPorUsuario(request.user.id);
        const total_sin_filtro = todasListas.length;
        let listas = todasListas;

        if (tipo) {
            listas = listas.filter((lista) => {
                const opciones = resolverOpciones(lista);
                return derivarTipoDesdeOpciones(opciones) === tipo;
            });
        }

        if (filtroCargar !== undefined) {
            listas = listas.filter((lista) => resolverOpciones(lista).cargar === filtroCargar);
        }

        if (filtroResponsables !== undefined) {
            listas = listas.filter((lista) => resolverOpciones(lista).responsables === filtroResponsables);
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
                const hechos = lista.resumen.etapa_2_completos;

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
       Si la lista no tiene etapa de carga, todos los items pendientes del check final se devuelven como para cargar. */
    async getParaCargar(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "ver");
        const opciones = resolverOpciones(lista);
        const listaParaLeer = await obtenerListaPobladaPorId(lista._id);
        const items = listaParaLeer.items || [];

        const itemsParaCargar = items
            .filter((item) => (opciones.cargar ? item.etapa_1 && !item.etapa_2 : !item.etapa_2))
            .map(serializarItem);

        const itemsCargados = items
            .filter((item) => item.etapa_2)
            .map(serializarItem);

        return response.status(200).json({
            ok: true,
            message: "Lista para cargar obtenida correctamente",
            data: {
                lista_id: lista._id,
                titulo: lista.titulo,
                nombre_etapa_1: lista.nombre_etapa_1,
                nombre_etapa_2: lista.nombre_etapa_2,
                opciones,
                items_para_cargar: itemsParaCargar,
                items_cargados: itemsCargados,
                resumen: calcularResumenLista({ ...listaParaLeer, opciones })
            }
        });
    }

    async update(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const body = request.body || {};
        const { titulo, descripcion, nombre_etapa_1, nombre_etapa_2 } = body;
        const opcionesAnteriores = resolverOpciones(lista);
        const bodyParaOpciones = { ...body };

        /* Compatibilidad con el formulario anterior: si manda el mismo `tipo` que ya
           se deriva de las opciones actuales, no debe pisar una combinacion guardada. */
        if (bodyParaOpciones.tipo !== undefined && bodyParaOpciones.tipo === derivarTipoDesdeOpciones(opcionesAnteriores)) {
            delete bodyParaOpciones.tipo;
        }

        const { opciones: opcionesNuevas, huboCambios: huboCambiosOpciones } = opcionesDesdeBody(bodyParaOpciones, opcionesAnteriores);
        let huboCambios = false;

        if (titulo !== undefined) {
            if (!validarStringRequerido(titulo)) {
                throw new ServerError("El campo titulo no puede estar vacío", 400);
            }
            lista.titulo = titulo.trim();
            huboCambios = true;
        }

        if (descripcion !== undefined) {
            if (typeof descripcion !== "string") {
                throw new ServerError("El campo descripcion debe ser texto", 400);
            }
            lista.descripcion = descripcion.trim();
            huboCambios = true;
        }

        if (huboCambiosOpciones) {
            lista.opciones = opcionesNuevas;
            sincronizarItemsAlCambiarOpciones(lista.items, opcionesAnteriores, opcionesNuevas);
            huboCambios = true;
        }

        if (nombre_etapa_1 !== undefined) {
            lista.nombre_etapa_1 = validarNombreEtapa(nombre_etapa_1, "nombre_etapa_1");
            huboCambios = true;
        }

        if (nombre_etapa_2 !== undefined) {
            lista.nombre_etapa_2 = validarNombreEtapa(nombre_etapa_2, "nombre_etapa_2");
            huboCambios = true;
        }

        if (!huboCambios) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        lista.fecha_actualizacion = new Date();
        await guardarLista(lista);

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
        const opciones = resolverOpciones(lista);

        if (!opciones.responsables && body.responsables !== undefined) {
            throw new ServerError("Los responsables solo se pueden asignar si la opción de responsables está activa", 400);
        }

        const itemNormalizado = await normalizarItemNuevo(body, 0, opciones);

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
        const opciones = resolverOpciones(lista);
        let huboCambios = false;

        if (!opciones.responsables && responsables !== undefined) {
            throw new ServerError("Los responsables solo se pueden asignar si la opción de responsables está activa", 400);
        }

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

        if (opciones.responsables && responsables !== undefined) {
            habiaResponsables = item.responsables.length > 0;
            const relacionesPrevias = [...item.responsables];
            const responsablesDocs = await resolverResponsables(responsables);
            item.responsables = armarRelacionesResponsables(responsablesDocs, relacionesPrevias);
            responsablesCambiaron = true;
            huboCambios = true;
        }

        if (!huboCambios) {
            throw new ServerError("No se envió ningún campo para actualizar", 400);
        }

        if (opciones.responsables) {
            sincronizarItemConResponsables(item, opciones, { responsablesCambiaron, habiaResponsables });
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

    /* Marca o desmarca un item segun las opciones activas:
       - etapa_2 es siempre el check final; etapa_1 solo existe si la etapa de carga esta activa.
       - Con responsables: el check final se marca por persona (responsable_id) y se completa
         cuando TODOS los responsables marcaron. El paso previo (si la carga esta activa) se marca por item.
       - Sin responsables (o con la opcion apagada): el item se marca directo en etapa_2.
       - Marcar el check final con etapa de carga activa completa automaticamente etapa_1.
       - Desmarcar etapa_1 tambien desmarca etapa_2. */
    async checkItem(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const item = buscarItemEnLista(lista, request.params.item_id);
        const { etapa, valor, responsable_id } = request.body || {};
        const ahora = new Date();
        const opciones = resolverOpciones(lista);
        const hayResponsableId = responsable_id !== undefined && responsable_id !== null && responsable_id !== "";

        if (valor !== undefined && typeof valor !== "boolean") {
            throw new ServerError("valor debe ser booleano", 400);
        }

        if (opciones.responsables) {
            if (item.responsables.length > 0) {
                if (hayResponsableId) {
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

                    sincronizarItemResponsables(item, { cargar: opciones.cargar, fecha: ahora });
                } else if (Number(etapa) === 1) {
                    if (!opciones.cargar) {
                        throw new ServerError("La etapa de carga no está activa en esta lista", 400);
                    }

                    aplicarCheckEtapa1ConResponsables(item, { valor, ahora });
                } else {
                    throw new ServerError("Indicá un responsable válido para marcar el ítem", 400);
                }
            } else {
                if (hayResponsableId) {
                    throw new ServerError("El ítem no tiene responsables asignados", 400);
                }

                aplicarCheckDirecto(item, { etapa, valor, opciones, ahora });
            }
        } else {
            if (hayResponsableId) {
                throw new ServerError("Los responsables no están activos en esta lista", 400);
            }

            aplicarCheckDirecto(item, { etapa, valor, opciones, ahora });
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

    /* Botón "Reutilizar": desmarca todos los items y conserva items y cantidades.
       Los items agregados directo a "Cargar" (ej: la carpa) no vuelven a "Comprar":
       quedan pendientes de cargar en la vista "Cargar".
       Tambien desmarca el llevado de cada responsable. */
    async reiniciar(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const opciones = resolverOpciones(lista);

        lista.items.forEach((item) => {
            item.etapa_2 = false;
            item.fecha_etapa_2 = null;
            /* La etapa previa solo se conserva activa para items directos a Cargar
               cuando la opcion de carga esta activa. */
            item.etapa_1 = opciones.cargar && Boolean(item.directo_a_cargar);
            item.fecha_etapa_1 = null;

            (item.responsables || []).forEach((relacion) => {
                relacion.llevado = false;
                relacion.fecha_llevado = null;
            });
        });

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
       Tambien desmarca el llevado de cada responsable. */
    async cargarDeNuevo(request, response) {
        const { lista } = await obtenerListaConAcceso(request.params.lista_id, request.user.id, "editar");
        const opciones = resolverOpciones(lista);

        if (!opciones.cargar) {
            throw new ServerError("La etapa de carga no está activa en esta lista", 400);
        }

        lista.items.forEach((item) => {
            item.etapa_2 = false;
            item.fecha_etapa_2 = null;

            (item.responsables || []).forEach((relacion) => {
                relacion.llevado = false;
                relacion.fecha_llevado = null;
            });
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
