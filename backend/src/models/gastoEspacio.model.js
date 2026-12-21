import mongoose from "mongoose";
import { ESPACIO_COLLECTION_NAME } from "./espacio.model.js";
import { PARTICIPANTE_ESPACIO_COLLECTION_NAME } from "./participanteEspacio.model.js";
import { LISTA_COLLECTION_NAME } from "./lista.model.js";

export const MONEDAS_SOPORTADAS = ["ARS", "USD"];
export const TIPOS_DIVISION_ESPACIO = ["equitativa", "porcentaje", "partes", "exacta"];

const participacionGastoSchema = new mongoose.Schema({
    fk_id_participante: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    /* Entero exacto en centavos (nunca float) */
    monto_centavos: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: Number.isInteger,
            message: "monto_centavos debe ser un entero"
        }
    },
    /* Valor original de division (ej: porcentaje o cantidad de partes) para edicion */
    valor_division: {
        type: Number,
        default: null
    }
}, { _id: false });

/* Gasto de un Espacio. Todo el dinero se guarda exclusivamente en enteros (centavos). */
const gastoEspacioSchema = new mongoose.Schema({
    fk_id_espacio: {
        ref: ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    concepto: {
        type: String,
        required: true,
        trim: true
    },
    moneda: {
        type: String,
        enum: MONEDAS_SOPORTADAS,
        default: "ARS",
        required: true
    },
    /* Entero exacto en centavos (ej: $15.000,00 -> 1500000) */
    monto_centavos: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: "monto_centavos debe ser un entero positivo"
        }
    },
    categoria: {
        type: String,
        default: "Otros",
        trim: true
    },
    fecha: {
        type: Date,
        default: Date.now,
        required: true
    },
    /* Mes contable YYYY-MM para resumenes mensuales y arrastre en Convivencia */
    periodo: {
        type: String,
        required: true,
        index: true
    },
    fk_id_pagador: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    tipo_division: {
        type: String,
        enum: TIPOS_DIVISION_ESPACIO,
        default: "equitativa",
        required: true
    },
    participantes: {
        type: [participacionGastoSchema],
        required: true
    },
    fk_id_lista_origen: {
        ref: LISTA_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    origen_item_id: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    fk_id_recurrente: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    nota: {
        type: String,
        default: "",
        trim: true
    },
    fk_id_creador_participante: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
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

gastoEspacioSchema.index({ fk_id_espacio: 1, moneda: 1, fecha: -1 });
gastoEspacioSchema.index({ fk_id_espacio: 1, periodo: 1 });

export const GASTO_ESPACIO_COLLECTION_NAME = "gastosEspacio";
const GastoEspacio = mongoose.model(
    GASTO_ESPACIO_COLLECTION_NAME,
    gastoEspacioSchema,
    GASTO_ESPACIO_COLLECTION_NAME
);

export default GastoEspacio;
