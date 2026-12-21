import ServerError from "./serverError.utils.js";
import { validarStringRequerido } from "./validations.utils.js";

export const TIPOS_LISTA = ["compra", "general", "evento"];
export const TIPOS_PLANTILLA = ["compra", "general"];
export const PERMISOS_LISTA = ["editar", "agregar"];

export function validarTipoLista(tipo) {
    if (!TIPOS_LISTA.includes(tipo)) {
        throw new ServerError("El tipo debe ser 'compra', 'general' o 'evento'", 400);
    }
}

/* Las plantillas y sugerencias siguen funcionando solo con listas normales */
export function validarTipoPlantilla(tipo) {
    if (!TIPOS_PLANTILLA.includes(tipo)) {
        throw new ServerError("El tipo de plantilla debe ser 'compra' o 'general'", 400);
    }
}

export function validarPermisoLista(permiso) {
    if (!PERMISOS_LISTA.includes(permiso)) {
        throw new ServerError("El permiso debe ser 'editar' o 'agregar'", 400);
    }
}

/* Acciones sobre una lista:
   - ver: consultar la lista.
   - agregar: sumar items nuevos.
   - editar: modificar datos de la lista, editar/eliminar items, marcar checks y reiniciar.
   - administrar: compartir, quitar accesos, eliminar la lista o publicarla como plantilla.
   Permisos:
   - creador: todas las acciones.
   - editar: ver, agregar y editar (no administrar).
   - agregar: solo ver y agregar items nuevos. */
export function tienePermisoLista(rol, accion) {
    if (rol === "creador") return true;
    if (accion === "ver") return rol === "editar" || rol === "agregar";
    if (accion === "agregar") return rol === "editar" || rol === "agregar";
    if (accion === "editar") return rol === "editar";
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

/* Nombres por defecto de las dos etapas segun el tipo de lista.
   Las listas normales tienen dos vistas:
   - "Comprar" (lista de compra) o "Preparar" (lista general): etapa 1.
   - "Cargar": etapa 2.
   En una lista de compras la etapa 1 se marca "Comprado" y la 2 "Cargado".
   En una lista general (ej. camping) la etapa 1 es "Listo" y la 2 "Cargado".
   En una lista de evento nace directamente en la etapa 2 (checklist): la etapa 1 no se usa. */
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

/* Normaliza un item de lista o de plantilla. Devuelve solo nombre, cantidad y notas. */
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
        notas: typeof item.notas === "string" ? item.notas.trim() : ""
    };
}

export function normalizarItems(items) {
    if (!Array.isArray(items)) {
        throw new ServerError("items debe ser un arreglo", 400);
    }

    return items.map((item, indice) => normalizarItem(item, indice));
}

/* Resumen de una lista. Ademas de los contadores historicos, calcula el avance de las dos vistas:
   - Vista "Comprar"/"Preparar": solo los items que no se agregaron directo a Cargar.
   - Vista "Cargar": los items que ya estan listos (etapa_1) o se agregaron directo.
   Ejemplo: Comprado 8/10 y Cargado 3/8. */
export function calcularResumenLista(lista) {
    const items = lista.items || [];
    const total_items = items.length;

    const items_comprar = items.filter((item) => !item.directo_a_cargar);
    const items_cargar = items.filter((item) => item.etapa_1);

    const comprados = items_comprar.filter((item) => item.etapa_1).length;
    const cargados = items_cargar.filter((item) => item.etapa_2).length;

    const etapa_1_completos = items.filter((item) => item.etapa_1).length;
    const etapa_2_completos = items.filter((item) => item.etapa_2).length;
    const pendientes_etapa_1 = total_items - etapa_1_completos;
    const para_cargar = items_cargar.filter((item) => !item.etapa_2).length;

    return {
        total_items,
        /* Vista "Comprar"/"Preparar" */
        total_comprar: items_comprar.length,
        comprados,
        porcentaje_comprar: items_comprar.length ? Math.round((comprados / items_comprar.length) * 100) : 0,
        /* Vista "Cargar" */
        total_cargar: items_cargar.length,
        cargados,
        porcentaje_carga: items_cargar.length ? Math.round((cargados / items_cargar.length) * 100) : 0,
        /* Contadores historicos (compatibilidad) */
        etapa_1_completos,
        etapa_2_completos,
        pendientes_etapa_1,
        para_cargar,
        porcentaje_etapa_1: total_items ? Math.round((etapa_1_completos / total_items) * 100) : 0,
        porcentaje_etapa_2: total_items ? Math.round((etapa_2_completos / total_items) * 100) : 0,
        completada: total_items > 0 && etapa_2_completos === total_items
    };
}

/* Convierte un item (o subdocumento) en objeto plano y normaliza sus responsables.
   Para listas normales responsables es siempre []. Para listas de evento cada elemento queda:
   { _id (relacion), id_responsable, nombre, color, llevado, fecha_llevado }.
   Si el documento viene populado, nombre sale del responsable; si no, queda null. */
export function serializarItem(item) {
    const objeto = typeof item.toObject === "function" ? item.toObject() : { ...item };

    return {
        ...objeto,
        responsables: (objeto.responsables || []).map((registro) => {
            /* Ya viene normalizado (por ejemplo si se serializa dos veces) */
            if (registro && registro.fk_id_responsable === undefined && registro.id_responsable !== undefined) {
                return {
                    _id: registro._id,
                    id_responsable: registro.id_responsable,
                    nombre: registro.nombre ?? null,
                    color: registro.color ?? null,
                    llevado: Boolean(registro.llevado),
                    fecha_llevado: registro.fecha_llevado ?? null
                };
            }

            const responsable = registro.fk_id_responsable;
            const idResponsable = responsable?._id ?? registro.fk_id_responsable;

            return {
                _id: registro._id,
                id_responsable: idResponsable,
                nombre: typeof responsable === "object" && responsable !== null ? responsable.nombre : null,
                color: typeof responsable === "object" && responsable !== null ? (responsable.color ?? null) : null,
                llevado: Boolean(registro.llevado),
                fecha_llevado: registro.fecha_llevado ?? null
            };
        })
    };
}

/* Convierte el documento de Mongoose en un objeto plano y le agrega:
   - items: con responsables normalizados (ver serializarItem).
   - resumen: contadores de items por etapa.
   - rol: "creador", "editar" o "agregar" segun el usuario indicado (si no se indica, se asume creador).
   - es_creador: booleano segun el usuario indicado.
   - compartidos: lista de usuarios con acceso (solo se expone al creador; los demas reciben []). */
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
    const objetoConItems = { ...objeto, items };

    return {
        ...objetoConItems,
        compartidos,
        rol,
        es_creador: esCreador,
        resumen: calcularResumenLista(objetoConItems)
    };
}
