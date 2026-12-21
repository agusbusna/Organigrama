import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { PLANTILLA_COLLECTION_NAME } from "./plantilla.model.js";
import { RESPONSABLE_EVENTO_COLLECTION_NAME } from "./responsableEvento.model.js";

/* Relacion item - responsable en listas de evento.
   El tildado es por persona: cada responsable marca por separado si llevo el item. */
const responsableItemSchema = new mongoose.Schema({
    fk_id_responsable: {
        ref: RESPONSABLE_EVENTO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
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
    notas: {
        type: String,
        default: "",
        trim: true
    },
    /* Vista "Comprar" / "Preparar": Comprado / Listo.
       Al marcarse, el ítem pasa automaticamente como pendiente a la vista "Cargar". */
    etapa_1: {
        type: Boolean,
        default: false
    },
    /* Vista "Cargar": Cargado (en el auto, mochila, etc.) */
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
    /* true si el ítem se agrego directo a "Cargar" (ej: la carpa, algo que ya está en casa).
       Nace en la vista "Cargar" sin pasar por "Comprar" y se mantiene ahí al reutilizar la lista. */
    directo_a_cargar: {
        type: Boolean,
        default: false
    },
    /* Responsables del item (solo listas de tipo "evento"). Puede quedar vacio = "Sin asignar" */
    responsables: {
        type: [responsableItemSchema],
        default: []
    }
});

/* Usuario con el que se compartio la lista y permiso que tiene:
   - "editar": puede modificar los datos de la lista, agregar/editar/eliminar items, marcar checks y reiniciar.
   - "agregar": solo puede ver la lista y agregar items nuevos. */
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
    /* Tipos:
       - "compra" / "general": listas normales con dos vistas: "Comprar" (o "Preparar") y "Cargar".
       - "evento": lista de evento con responsables; nace en etapa 2 (checklist) y el tildado es por responsable. */
    tipo: {
        type: String,
        enum: ["compra", "general", "evento"],
        default: "general"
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
    /* Usuarios a los que se les compartio la lista, con su permiso */
    compartidos: {
        type: [compartidoListaSchema],
        default: []
    },
    /* Si la lista se creo clonando una plantilla, guarda cual fue */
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
