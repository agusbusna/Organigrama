import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";

export const itemPlantillaSchema = new mongoose.Schema({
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
    }
});

const opcionesPlantillaSchema = new mongoose.Schema({
    cargar: {
        type: Boolean,
        default: false
    },
    responsables: {
        type: Boolean,
        default: false
    }
}, { _id: false });

const plantillaSchema = new mongoose.Schema({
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
    opciones: {
        type: opcionesPlantillaSchema,
        default: undefined
    },
    /* Campos legacy conservados solo para leer documentos existentes. */
    tipo: {
        type: String,
        enum: ["compra", "general", "evento"],
        default: undefined
    },
    usar_segunda_etapa: {
        type: Boolean,
        default: undefined
    },
    usar_responsables: {
        type: Boolean,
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
        type: [itemPlantillaSchema],
        default: []
    },
    fk_id_creador: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    veces_clonada: {
        type: Number,
        default: 0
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

export const PLANTILLA_COLLECTION_NAME = "plantillas";
const Plantilla = mongoose.model(PLANTILLA_COLLECTION_NAME, plantillaSchema, PLANTILLA_COLLECTION_NAME);

export default Plantilla;
