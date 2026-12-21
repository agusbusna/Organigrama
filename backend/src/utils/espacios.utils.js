import crypto from "crypto";
import ServerError from "./serverError.utils.js";
import { esObjectIdValido } from "./validations.utils.js";
import { TIPOS_ESPACIO } from "../models/espacio.model.js";
import { ROLES_ESPACIO } from "../models/participanteEspacio.model.js";

export { TIPOS_ESPACIO, ROLES_ESPACIO };

/* Sugerencias por tipo de Espacio (siempre editables por el usuario) */
export const SUGERENCIAS_POR_TIPO = Object.freeze({
    viaje: {
        etiqueta: "Viaje",
        descripcion: "Vacaciones, escapadas o camping",
        categorias_gasto: [
            "Alojamiento",
            "Transporte",
            "Comida y bebida",
            "Supermercado",
            "Excursiones",
            "Nafta y peajes",
            "Otros"
        ],
        listas: [
            {
                titulo: "Comida y bebida",
                descripcion: "Cosas para comprar antes o durante el viaje",
                usar_segunda_etapa: true,
                usar_responsables: false
            },
            {
                titulo: "Equipaje y equipo",
                descripcion: "Ropa, cargadores, equipo de camping",
                usar_segunda_etapa: false,
                usar_responsables: true
            },
            {
                titulo: "Documentos",
                descripcion: "DNI, pasajes, reservas, seguro",
                usar_segunda_etapa: false,
                usar_responsables: false
            }
        ]
    },
    evento: {
        etiqueta: "Evento",
        descripcion: "Asados, cumpleaños, fiestas o juntadas",
        categorias_gasto: [
            "Comida",
            "Bebida",
            "Decoración",
            "Alquiler",
            "Hielo y carbón",
            "Otros"
        ],
        listas: [
            {
                titulo: "Qué trae cada uno",
                descripcion: "Coordiná responsables para no repetir",
                usar_segunda_etapa: false,
                usar_responsables: true
            },
            {
                titulo: "Compras del evento",
                descripcion: "Lo que hay que pasar a comprar",
                usar_segunda_etapa: true,
                usar_responsables: false
            }
        ]
    },
    convivencia: {
        etiqueta: "Convivencia",
        descripcion: "Casa o depto compartido con gastos mensuales",
        categorias_gasto: [
            "Alquiler",
            "Expensas",
            "Luz",
            "Gas",
            "Agua",
            "Internet",
            "Supermercado",
            "Limpieza",
            "Otros"
        ],
        listas: [
            {
                titulo: "Compras de la casa",
                descripcion: "Lo que falta en la alacena o limpieza",
                usar_segunda_etapa: true,
                usar_responsables: false
            },
            {
                titulo: "Tareas del hogar",
                descripcion: "Pendientes y responsables",
                usar_segunda_etapa: false,
                usar_responsables: true
            }
        ]
    },
    compra: {
        etiqueta: "Compra",
        descripcion: "Compra grupal o proyecto compartido",
        categorias_gasto: [
            "Supermercado",
            "Materiales",
            "Envío",
            "Otros"
        ],
        listas: [
            {
                titulo: "Lista de compras",
                descripcion: "Comprá primero y confirmá carga después",
                usar_segunda_etapa: true,
                usar_responsables: false
            }
        ]
    },
    otro: {
        etiqueta: "Otro",
        descripcion: "Cualquier proyecto o actividad en grupo",
        categorias_gasto: [
            "General",
            "Comida",
            "Transporte",
            "Servicios",
            "Otros"
        ],
        listas: [
            {
                titulo: "Pendientes",
                descripcion: "Checklist general del espacio",
                usar_segunda_etapa: false,
                usar_responsables: true
            }
        ]
    }
});

export function sugerenciasParaTipo(tipo) {
    return SUGERENCIAS_POR_TIPO[tipo] || SUGERENCIAS_POR_TIPO.otro;
}

export function validarTipoEspacio(tipo) {
    if (!TIPOS_ESPACIO.includes(tipo)) {
        throw new ServerError("El tipo debe ser 'viaje', 'evento', 'convivencia', 'compra' u 'otro'", 400);
    }
}

export function validarRolEspacio(rol) {
    if (!ROLES_ESPACIO.includes(rol)) {
        throw new ServerError("El rol debe ser 'organizador' o 'participante'", 400);
    }
}

export function validarFechaOpcional(valor, campo) {
    if (valor === undefined || valor === null || valor === "") {
        return null;
    }

    if (typeof valor !== "string" && !(valor instanceof Date)) {
        throw new ServerError(`${campo} debe ser una fecha válida`, 400);
    }

    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) {
        throw new ServerError(`${campo} debe ser una fecha válida`, 400);
    }

    return fecha;
}

export function normalizarCategorias(categorias, tipo) {
    if (categorias === undefined) {
        return [...sugerenciasParaTipo(tipo).categorias_gasto];
    }

    if (!Array.isArray(categorias)) {
        throw new ServerError("categorias_gasto debe ser un arreglo de textos", 400);
    }

    const vistos = new Set();
    const limpias = [];

    for (const cat of categorias) {
        if (typeof cat !== "string") continue;
        const texto = cat.trim();
        if (!texto || texto.length > 60) continue;
        const clave = texto.toLowerCase();
        if (!vistos.has(clave)) {
            vistos.add(clave);
            limpias.push(texto);
        }
    }

    return limpias.length > 0 ? limpias : ["Otros"];
}

export function generarTokenInvitacion() {
    return crypto.randomBytes(24).toString("base64url");
}

export function hashearTokenInvitacion(token) {
    return crypto.createHash("sha256").update(String(token)).digest("hex");
}

export function validarObjectIdEspacio(espacio_id) {
    if (!esObjectIdValido(String(espacio_id ?? ""))) {
        throw new ServerError("El id del espacio no es válido", 400);
    }
}

/* Arma el actor unificado desde request (usuario registrado o invitado) */
export function obtenerActor(request) {
    if (request.user) {
        return {
            tipo: "usuario",
            usuario_id: String(request.user.id),
            participante_id: null,
            espacio_id: null,
            nombre: request.user.name || ""
        };
    }

    if (request.guest) {
        return {
            tipo: "invitado",
            usuario_id: null,
            participante_id: String(request.guest.participante_id),
            espacio_id: String(request.guest.espacio_id),
            invitacion_id: String(request.guest.invitacion_id),
            nombre: request.guest.name || ""
        };
    }

    return null;
}

/* Determina el permiso de un participante en un Espacio */
export function puedeAdministrarEspacio(participante) {
    return Boolean(participante && participante.activo !== false && participante.rol === "organizador");
}
