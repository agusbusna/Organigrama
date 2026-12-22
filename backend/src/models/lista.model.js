import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { PLANTILLA_COLLECTION_NAME } from "./plantilla.model.js";
import { RESPONSABLE_EVENTO_COLLECTION_NAME } from "./responsableEvento.model.js";
import { ESPACIO_COLLECTION_NAME } from "./espacio.model.js";
import { PARTICIPANTE_ESPACIO_COLLECTION_NAME } from "./participanteEspacio.model.js";

/* Relacion item - responsable.
   - En listas sueltas apunta a ResponsableEvento (fk_id_responsable).
   - En listas dentro de un Espacio apunta a un participante (fk_id_participante).
   El tildado es por persona: cada responsable marca por separado si llevo el item. */
const responsableItemSchema = new mongoose.Schema({
    fk_id_responsable: {
        ref: RESPONSABLE_EVENTO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    fk_id_participante: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    llevado: {
        type: Boolean,
        default: false
    },
    fecha_llevado: {
        type: Date,
        default: null
    }
});

const itemListaSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    cantidad: {
        type: Number,
        default: 1,
        min: 0.01
    },
    cantidad_texto: {
        type: String,
        default: "",
        trim: true
    },
    notas: {
        type: String,
        default: "",
        trim: true
    },
    /* Etapa 1: Comprado / Listo. */
    etapa_1: {
        type: Boolean,
        default: false
    },
    /* Etapa 2: Cargado / Llevado. */
    etapa_2: {
        type: Boolean,
        default: false
    },
    fecha_etapa_1: {
        type: Date,
        default: null
    },
    fecha_etapa_2: {
        type: Date,
        default: null
    },
    /* true si el ítem se agrego directo a "Cargar" (ej: la carpa, algo que ya está en casa). */
    directo_a_cargar: {
        type: Boolean,
        default: false
    },
    /* Responsables del item (listas con responsables o legacy tipo "evento"). */
    responsables: {
        type: [responsableItemSchema],
        default: []
    },
    /* Si este item comprado ya se cargo como gasto en Cuentas Claras */
    fk_id_gasto: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    }
});

const opcionesListaSchema = new mongoose.Schema({
    /* Etapa de carga: agrega un paso previo (etapa_1) antes del check final (etapa_2). */
    cargar: {
        type: Boolean,
        default: false
    },
    /* Responsables: asigna personas a los items y el check final se completa entre todos. */
    responsables: {
        type: Boolean,
        default: false
    }
}, { _id: false });

const compartidoListaSchema = new mongoose.Schema({
    fk_id_usuario: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    permiso: {
        type: String,
        enum: ["editar", "agregar"],
        required: true
    },
    fecha_compartido: {
        type: Date,
        default: Date.now
    }
});

const listaSchema = new mongoose.Schema({
    titulo: {
        type: String,
        required: true,
        trim: true
    },
    descripcion: {
        type: String,
        default: "",
        trim: true
    },
    /* Espacio al que pertenece (null = lista suelta, sin Espacio) */
    fk_id_espacio: {
        ref: ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null,
        index: true
    },
    /* Opciones del checklist unificado. Los documentos legacy pueden no tenerlas
       y se resuelven a partir de `tipo` / `usar_segunda_etapa` / `usar_responsables`. */
    opciones: {
        type: opcionesListaSchema,
        default: undefined
    },
    /* Campos legacy conservados solo para leer documentos existentes. */
    usar_segunda_etapa: {
        type: Boolean,
        default: undefined
    },
    usar_responsables: {
        type: Boolean,
        default: undefined
    },
    tipo: {
        type: String,
        enum: ["compra", "general", "evento"],
        default: undefined
    },
    nombre_etapa_1: {
        type: String,
        default: "Listo",
        trim: true
    },
    nombre_etapa_2: {
        type: String,
        default: "Cargado",
        trim: true
    },
    items: {
        type: [itemListaSchema],
        default: []
    },
    fk_id_creador: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    compartidos: {
        type: [compartidoListaSchema],
        default: []
    },
    fk_id_plantilla_origen: {
        ref: PLANTILLA_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    },
    fecha_actualizacion: {
        type: Date,
        default: Date.now
    }
});

export const LISTA_COLLECTION_NAME = "listas";
const Lista = mongoose.model(LISTA_COLLECTION_NAME, listaSchema, LISTA_COLLECTION_NAME);

export default Lista;
