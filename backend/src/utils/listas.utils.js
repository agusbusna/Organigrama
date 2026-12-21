import ServerError from "./serverError.utils.js";
import { validarStringRequerido } from "./validations.utils.js";

export const TIPOS_LISTA = ["compra", "general", "evento"];
export const TIPOS_PLANTILLA = ["compra", "general", "evento"];
export const PERMISOS_LISTA = ["editar", "agregar"];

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

/* Resuelve las dos opciones simples respetando listas legacy */
export function resolverOpcionesLista(lista) {
    const esLegacyEvento = lista?.tipo === "evento";
    const usar_segunda_etapa = typeof lista?.usar_segunda_etapa === "boolean"
        ? lista.usar_segunda_etapa
        : !esLegacyEvento;
    const usar_responsables = typeof lista?.usar_responsables === "boolean"
        ? lista.usar_responsables
        : esLegacyEvento;

    return { usar_segunda_etapa, usar_responsables };
}

/* Mapea las dos opciones simples al campo `tipo` legacy para mantener compatibilidad */
export function derivarTipoDesdeOpciones({ usar_segunda_etapa = true, usar_responsables = false }) {
    if (usar_responsables && !usar_segunda_etapa) return "evento";
    if (usar_segunda_etapa) return "compra";
    return "general";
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

export function itemEstaPendiente(item, usar_segunda_etapa) {
    if (!usar_segunda_etapa) {
        return !item.etapa_1 && !item.etapa_2;
    }
    return !item.etapa_2;
}

export function calcularResumenLista(lista) {
    const items = lista.items || [];
    const total_items = items.length;
    const { usar_segunda_etapa } = resolverOpcionesLista(lista);

    const items_comprar = items.filter((item) => !item.directo_a_cargar);
    const items_cargar = items.filter((item) => item.etapa_1);

    const comprados = items_comprar.filter((item) => item.etapa_1).length;
    const cargados = items_cargar.filter((item) => item.etapa_2).length;

    const etapa_1_completos = items.filter((item) => item.etapa_1).length;
    const etapa_2_completos = items.filter((item) => item.etapa_2).length;
    const pendientes_etapa_1 = total_items - etapa_1_completos;
    const para_cargar = items_cargar.filter((item) => !item.etapa_2).length;

    const pendientes = usar_segunda_etapa
        ? items.filter((item) => !item.etapa_2).length
        : items.filter((item) => !item.etapa_2).length;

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
    const opciones = resolverOpcionesLista(objeto);
    const objetoConItems = { ...objeto, items, ...opciones };

    return {
        ...objetoConItems,
        compartidos,
        rol,
        es_creador: esCreador,
        resumen: calcularResumenLista(objetoConItems)
    };
}
