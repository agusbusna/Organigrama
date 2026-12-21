import mongoose from "mongoose";
import { ESPACIO_COLLECTION_NAME } from "./espacio.model.js";
import { PARTICIPANTE_ESPACIO_COLLECTION_NAME } from "./participanteEspacio.model.js";
import { MONEDAS_SOPORTADAS, TIPOS_DIVISION_ESPACIO } from "./gastoEspacio.model.js";

const participacionRecurrenteSchema = new mongoose.Schema({
    fk_id_participante: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    valor_division: {
        type: Number,
        default: null
    }
}, { _id: false });

/* Plantilla de gasto recurrente (exclusivo de Espacios tipo "convivencia").
   Cada mes se puede cargar/confirmar el gasto con el monto real editable. */
const gastoRecurrenteSchema = new mongoose.Schema({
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
    categoria: {
        type: String,
        default: "Servicios",
        trim: true
    },
    moneda: {
        type: String,
        enum: MONEDAS_SOPORTADAS,
        default: "ARS",
        required: true
    },
    /* Monto base sugerido en centavos enteros (editable al cargar cada mes) */
    monto_centavos_base: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: "monto_centavos_base debe ser un entero positivo"
        }
    },
    fk_id_pagador_default: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    tipo_division: {
        type: String,
        enum: TIPOS_DIVISION_ESPACIO,
        default: "equitativa"
    },
    participantes: {
        type: [participacionRecurrenteSchema],
        default: []
    },
    dia_vencimiento: {
        type: Number,
        default: null,
        min: 1,
        max: 31
    },
    activo: {
        type: Boolean,
        default: true
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    }
});

export const GASTO_RECURRENTE_COLLECTION_NAME = "gastosRecurrentes";
const GastoRecurrente = mongoose.model(
    GASTO_RECURRENTE_COLLECTION_NAME,
    gastoRecurrenteSchema,
    GASTO_RECURRENTE_COLLECTION_NAME
);

export default GastoRecurrente;
