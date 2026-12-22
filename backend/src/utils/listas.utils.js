import ServerError from "./serverError.utils.js";
import { validarStringRequerido } from "./validations.utils.js";

/* Tipos legacy: se conservan solo para leer documentos viejos y para
   compatibilidad de la API mientras termina la migracion al modelo unificado. */
export const TIPOS_LISTA = ["compra", "general", "evento"];
export const TIPOS_PLANTILLA = ["compra", "general", "evento"];
export const PERMISOS_LISTA = ["editar", "agregar"];

export const OPCIONES_LISTA_DEFECTO = Object.freeze({
    cargar: false,
    responsables: false
});

export function validarTipoLista(tipo) {
    if (!TIPOS_LISTA.includes(tipo)) {
        throw new ServerError("El tipo debe ser 'compra', 'general' o 'evento'", 400);
    }
}

export function validarTipoPlantilla(tipo) {
    if (!TIPOS_PLANTILLA.includes(tipo)) {
        throw new ServerError("El tipo de plantilla debe ser 'compra', 'general' o 'evento'", 400);
    }
}

export function validarPermisoLista(permiso) {
    if (!PERMISOS_LISTA.includes(permiso)) {
        throw new ServerError("El permiso debe ser 'editar' o 'agregar'", 400);
    }
}

/* Opciones canonicas de una lista/plantilla.
   - Si el documento ya tiene `opciones`, se usan esas.
   - Si viene de la migracion intermedia con `usar_segunda_etapa`/`usar_responsables`,
     se respetan esos booleanos.
   - Si es un documento legacy solo con `tipo`:
       evento -> responsables (sin etapa de carga)
       compra/general -> etapa de carga
   - Si no hay ninguno, el defecto es un checklist simple. */
export function resolverOpciones(lista) {
    const opciones = lista?.opciones;

    if (opciones && typeof opciones === "object" && !Array.isArray(opciones)) {
        const tieneCargar = typeof opciones.cargar === "boolean";
        const tieneResponsables = typeof opciones.responsables === "boolean";

        if (tieneCargar || tieneResponsables) {
            return {
                cargar: tieneCargar ? opciones.cargar : false,
                responsables: tieneResponsables ? opciones.responsables : false
            };
        }
    }

    const tieneUsarSegundaEtapa = typeof lista?.usar_segunda_etapa === "boolean";
    const tieneUsarResponsables = typeof lista?.usar_responsables === "boolean";

    if (tieneUsarSegundaEtapa || tieneUsarResponsables) {
        return {
            cargar: tieneUsarSegundaEtapa ? lista.usar_segunda_etapa : true,
            responsables: tieneUsarResponsables ? lista.usar_responsables : false
        };
    }

    if (lista?.tipo === "evento") {
        return { cargar: false, responsables: true };
    }

    if (lista?.tipo === "compra" || lista?.tipo === "general") {
        return { cargar: true, responsables: false };
    }

    return { ...OPCIONES_LISTA_DEFECTO };
}

/* Compatibilidad con el contrato anterior de las utilidades. */
export function resolverOpcionesLista(lista) {
    const { cargar, responsables } = resolverOpciones(lista);
    return {
        usar_segunda_etapa: cargar,
        usar_responsables: responsables
    };
}

/* Mapea las dos opciones al campo `tipo` legacy. Solo se usa por compatibilidad. */
export function derivarTipoDesdeOpciones({
    usar_segunda_etapa,
    usar_responsables,
    cargar,
    responsables
} = {}) {
    const usaCarga = typeof cargar === "boolean" ? cargar : Boolean(usar_segunda_etapa);
    const usaResponsables = typeof responsables === "boolean" ? responsables : Boolean(usar_responsables);

    if (usaResponsables && !usaCarga) return "evento";
    if (usaCarga) return "compra";
    return "general";
}

export function normalizarOpciones(entrada) {
    if (entrada === undefined) return {};

    if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) {
        throw new ServerError("El campo opciones debe ser un objeto con cargar y responsables", 400);
    }

    const resultado = {};

    if (entrada.cargar !== undefined) {
        if (typeof entrada.cargar !== "boolean") {
            throw new ServerError("opciones.cargar debe ser booleano", 400);
        }
        resultado.cargar = entrada.cargar;
    }

    if (entrada.responsables !== undefined) {
        if (typeof entrada.responsables !== "boolean") {
            throw new ServerError("opciones.responsables debe ser booleano", 400);
        }
        resultado.responsables = entrada.responsables;
    }

    return resultado;
}

/* Lee las opciones de un body aceptando el contrato nuevo y, durante la
   transicion, los campos legacy. Devuelve { opciones, huboCambios }. */
export function opcionesDesdeBody(body = {}, actual = OPCIONES_LISTA_DEFECTO) {
    const resultado = {
        cargar: Boolean(actual?.cargar),
        responsables: Boolean(actual?.responsables)
    };
    let huboCambios = false;

    if (body.opciones !== undefined) {
        Object.assign(resultado, normalizarOpciones(body.opciones));
        huboCambios = true;
    }

    if (typeof body.usar_segunda_etapa === "boolean") {
        resultado.cargar = body.usar_segunda_etapa;
        huboCambios = true;
    }

    if (typeof body.usar_responsables === "boolean") {
        resultado.responsables = body.usar_responsables;
        huboCambios = true;
    }

    if (!huboCambios && body.tipo !== undefined) {
        validarTipoLista(body.tipo);

        if (body.tipo === "evento") {
            resultado.cargar = false;
            resultado.responsables = true;
        } else {
            resultado.cargar = true;
            resultado.responsables = false;
        }

        huboCambios = true;
    }

    return { opciones: resultado, huboCambios };
}

/* Parsea un texto multilinea en items rapidos (uno por linea).
   Soporta cantidad opcional inicial ("2x Pan", "3 Leche") y responsables entre parentesis
   ("Carpa (Ana, Beto)"). */
export function parsearLineasRapidas(texto) {
    if (typeof texto !== "string") return [];

    return texto
        .split(/\r?\n/)
        .map((linea) => linea.trim())
        .filter(Boolean)
        .map((linea) => {
            let resto = linea;
            let responsables = [];

            const matchResp = resto.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
            if (matchResp && matchResp[1].trim()) {
                resto = matchResp[1].trim();
                responsables = matchResp[2]
                    .split(/[,;]/)
                    .map((n) => n.trim().replace(/\s+/g, " "))
                    .filter(Boolean);
            }

            let cantidad = 1;
            let cantidad_texto = "";
            const matchCant = resto.match(/^(\d+(?:[.,]\d+)?)\s*[xX×]?\s+(.+)$/);
            if (matchCant) {
                const n = Number(matchCant[1].replace(",", "."));
                if (Number.isFinite(n) && n > 0) {
                    cantidad = n;
                    cantidad_texto = matchCant[1];
                    resto = matchCant[2].trim();
                }
            }

            return {
                nombre: resto,
                cantidad,
                cantidad_texto,
                responsables
            };
        });
}

export function tienePermisoLista(rol, accion) {
    if (rol === "creador" || rol === "organizador") return true;
    if (accion === "ver") return rol === "editar" || rol === "agregar" || rol === "participante";
    if (accion === "agregar") return rol === "editar" || rol === "agregar" || rol === "participante";
    if (accion === "editar") return rol === "editar" || rol === "participante";
    return false;
}

export function mensajePermisoLista(accion) {
    if (accion === "editar") {
        return "Tu permiso en esta lista es solo para agregar ítems: no podés editar ni eliminar contenido ni marcar checks";
    }
    if (accion === "administrar") {
        return "Solo el creador de la lista puede realizar esta acción";
    }
    return "No tenés permiso para realizar esta acción en la lista";
}

export function etapasPorDefecto(tipo) {
    if (tipo === "compra") {
        return { nombre_etapa_1: "Comprado", nombre_etapa_2: "Cargado" };
    }
    if (tipo === "evento") {
        return { nombre_etapa_1: "Listo", nombre_etapa_2: "Llevado" };
    }
    return { nombre_etapa_1: "Listo", nombre_etapa_2: "Cargado" };
}

export function etapasPorDefectoOpciones(opciones) {
    if (opciones?.cargar) {
        return { nombre_etapa_1: "Listo", nombre_etapa_2: "Cargado" };
    }

    return { nombre_etapa_1: "Listo", nombre_etapa_2: "Listo" };
}

export function validarNombreEtapa(valor, campo) {
    if (!validarStringRequerido(valor)) {
        throw new ServerError(`El campo ${campo} debe ser un texto no vacío`, 400);
    }
    return valor.trim();
}

function normalizarCantidad(cantidad, nombreItem) {
    if (cantidad === undefined || cantidad === null || cantidad === "") {
        return 1;
    }

    const numero = Number(cantidad);
    if (!Number.isFinite(numero) || numero <= 0) {
        throw new ServerError(`La cantidad de "${nombreItem}" debe ser un número mayor a 0`, 400);
    }

    return numero;
}

export function normalizarItem(item, indice) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new ServerError(`El ítem ${indice + 1} no tiene un formato válido`, 400);
    }

    if (!validarStringRequerido(item.nombre)) {
        throw new ServerError(`El nombre del ítem ${indice + 1} es requerido`, 400);
    }

    if (item.notas !== undefined && item.notas !== null && typeof item.notas !== "string") {
        throw new ServerError(`Las notas del ítem "${item.nombre.trim()}" deben ser texto`, 400);
    }

    return {
        nombre: item.nombre.trim(),
        cantidad: normalizarCantidad(item.cantidad, item.nombre.trim()),
        cantidad_texto: typeof item.cantidad_texto === "string" ? item.cantidad_texto.trim() : "",
        notas: typeof item.notas === "string" ? item.notas.trim() : ""
    };
}

export function normalizarItems(items) {
    if (!Array.isArray(items)) {
        throw new ServerError("items debe ser un arreglo", 400);
    }

    return items.map((item, indice) => normalizarItem(item, indice));
}

/* Recalcula el check final de un item con responsables a partir del llevado
   de cada persona. Si la etapa de carga esta activa y el item queda completo,
   tambien asegura que el paso previo quede marcado. */
export function sincronizarItemResponsables(item, { cargar = false, fecha = new Date() } = {}) {
    const relaciones = item.responsables || [];
    if (relaciones.length === 0) return;

    const completo = relaciones.every((relacion) => relacion.llevado);
    item.etapa_2 = completo;

    if (completo) {
        if (cargar) item.etapa_1 = true;

        const fechas = relaciones
            .map((relacion) => relacion.fecha_llevado)
            .filter(Boolean)
            .map((fechaRelacion) => new Date(fechaRelacion).getTime())
            .filter((valor) => Number.isFinite(valor));

        item.fecha_etapa_2 = fechas.length ? new Date(Math.max(...fechas)) : (item.fecha_etapa_2 || fecha);
    } else {
        item.fecha_etapa_2 = null;
    }
}

/* Ajusta los checks de los items cuando se activan opciones que estaban ocultas.
   No borra datos: solo vuelve a derivar el estado visible. */
export function sincronizarItemsAlCambiarOpciones(items, opcionesAnteriores, opcionesNuevas, fecha = new Date()) {
    const responsablesActivados = opcionesNuevas.responsables && !opcionesAnteriores.responsables;
    const cargarActivada = opcionesNuevas.cargar && !opcionesAnteriores.cargar;

    (items || []).forEach((item) => {
        if (cargarActivada && (item.etapa_2 || item.directo_a_cargar)) {
            item.etapa_1 = true;
        }

        if (responsablesActivados && (item.responsables || []).length > 0) {
            sincronizarItemResponsables(item, { cargar: opcionesNuevas.cargar, fecha });
        }
    });
}

export function itemEstaPendiente(item, usar_segunda_etapa) {
    if (!usar_segunda_etapa) {
        return !item.etapa_2;
    }
    return !item.etapa_2;
}

export function calcularResumenLista(lista) {
    const items = lista.items || [];
    const total_items = items.length;
    const { cargar } = resolverOpciones(lista);

    const etapa_1_completos = items.filter((item) => item.etapa_1).length;
    const etapa_2_completos = items.filter((item) => item.etapa_2).length;
    const pendientes = items.filter((item) => !item.etapa_2).length;

    if (!cargar) {
        const porcentaje = total_items ? Math.round((etapa_2_completos / total_items) * 100) : 0;

        return {
            total_items,
            total_comprar: 0,
            comprados: 0,
            porcentaje_comprar: 0,
            total_cargar: total_items,
            cargados: etapa_2_completos,
            porcentaje_carga: porcentaje,
            etapa_1_completos,
            etapa_2_completos,
            pendientes_etapa_1: 0,
            pendientes,
            para_cargar: pendientes,
            porcentaje_etapa_1: 0,
            porcentaje_etapa_2: porcentaje,
            completada: total_items > 0 && etapa_2_completos === total_items
        };
    }

    const items_comprar = items.filter((item) => !item.directo_a_cargar);
    const items_cargar = items.filter((item) => item.etapa_1);
    const comprados = items_comprar.filter((item) => item.etapa_1).length;
    const cargados = items_cargar.filter((item) => item.etapa_2).length;
    const pendientes_etapa_1 = total_items - etapa_1_completos;
    const para_cargar = items_cargar.filter((item) => !item.etapa_2).length;

    return {
        total_items,
        total_comprar: items_comprar.length,
        comprados,
        porcentaje_comprar: items_comprar.length ? Math.round((comprados / items_comprar.length) * 100) : 0,
        total_cargar: items_cargar.length,
        cargados,
        porcentaje_carga: items_cargar.length ? Math.round((cargados / items_cargar.length) * 100) : 0,
        etapa_1_completos,
        etapa_2_completos,
        pendientes_etapa_1,
        pendientes,
        para_cargar,
        porcentaje_etapa_1: total_items ? Math.round((etapa_1_completos / total_items) * 100) : 0,
        porcentaje_etapa_2: total_items ? Math.round((etapa_2_completos / total_items) * 100) : 0,
        completada: total_items > 0 && etapa_2_completos === total_items
    };
}

export function serializarItem(item) {
    const objeto = typeof item.toObject === "function" ? item.toObject() : { ...item };

    return {
        ...objeto,
        responsables: (objeto.responsables || []).map((registro) => {
            if (registro && registro.fk_id_responsable === undefined && registro.fk_id_participante === undefined && registro.id_responsable !== undefined) {
                return {
                    _id: registro._id,
                    id_responsable: registro.id_responsable,
                    id_participante: registro.id_participante ?? null,
                    nombre: registro.nombre ?? null,
                    color: registro.color ?? null,
                    llevado: Boolean(registro.llevado),
                    fecha_llevado: registro.fecha_llevado ?? null
                };
            }

            const participante = registro.fk_id_participante;
            const responsable = registro.fk_id_responsable;
            const entidad = participante || responsable;
            const idParticipante = participante?._id ?? registro.fk_id_participante ?? null;
            const idResponsable = responsable?._id ?? registro.fk_id_responsable ?? idParticipante;

            return {
                _id: registro._id,
                id_responsable: idResponsable,
                id_participante: idParticipante,
                nombre: typeof entidad === "object" && entidad !== null ? entidad.nombre : null,
                color: typeof entidad === "object" && entidad !== null ? (entidad.color ?? null) : null,
                llevado: Boolean(registro.llevado),
                fecha_llevado: registro.fecha_llevado ?? null
            };
        })
    };
}

function quitarCamposLegacy(objeto) {
    const {
        tipo: _tipo,
        usar_segunda_etapa: _usarSegundaEtapa,
        usar_responsables: _usarResponsables,
        ...resto
    } = objeto || {};

    return resto;
}

export function serializarLista(lista, usuario_id) {
    const objeto = typeof lista.toObject === "function" ? lista.toObject() : { ...lista };
    const idCreador = objeto.fk_id_creador?._id ?? objeto.fk_id_creador;
    const hayUsuario = usuario_id !== undefined && usuario_id !== null;
    const esCreador = hayUsuario ? String(idCreador) === String(usuario_id) : true;

    let rol = null;

    if (esCreador) {
        rol = "creador";
    } else if (hayUsuario) {
        const compartido = (objeto.compartidos || []).find(
            (registro) => String(registro.fk_id_usuario?._id ?? registro.fk_id_usuario) === String(usuario_id)
        );
        rol = compartido ? compartido.permiso : null;
    }

    const compartidos = esCreador
        ? (objeto.compartidos || [])
            .filter((registro) => registro.fk_id_usuario)
            .map((registro) => ({
                _id: registro._id,
                fk_id_usuario: registro.fk_id_usuario,
                permiso: registro.permiso,
                fecha_compartido: registro.fecha_compartido
            }))
        : [];

    const items = (objeto.items || []).map(serializarItem);
    const opciones = resolverOpciones(objeto);
    const objetoConItems = {
        ...quitarCamposLegacy(objeto),
        items,
        opciones
    };

    return {
        ...objetoConItems,
        compartidos,
        rol,
        es_creador: esCreador,
        resumen: calcularResumenLista(objetoConItems)
    };
}

export function serializarPlantilla(plantilla) {
    const objeto = typeof plantilla.toObject === "function" ? plantilla.toObject() : { ...plantilla };
    const opciones = resolverOpciones(objeto);

    return {
        ...quitarCamposLegacy(objeto),
        opciones
    };
}
