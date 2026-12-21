import mongoose from "mongoose";
import { ESPACIO_COLLECTION_NAME } from "./espacio.model.js";
import { PARTICIPANTE_ESPACIO_COLLECTION_NAME } from "./participanteEspacio.model.js";
import { MONEDAS_SOPORTADAS } from "./gastoEspacio.model.js";

/* Pago (total o parcial) entre dos participantes de un Espacio.
   Se conserva el historial aunque se anule (anulado: true). */
const pagoEspacioSchema = new mongoose.Schema({
    fk_id_espacio: {
        ref: ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    moneda: {
        type: String,
        enum: MONEDAS_SOPORTADAS,
        default: "ARS",
        required: true
    },
    monto_centavos: {
        type: Number,
        required: true,
        min: 1,
        validate: {
            validator: Number.isInteger,
            message: "monto_centavos debe ser un entero positivo"
        }
    },
    /* Quien paga / transfiere la plata */
    fk_id_pagador: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    /* Quien recibe el pago */
    fk_id_receptor: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    fecha: {
        type: Date,
        default: Date.now,
        required: true
    },
    periodo: {
        type: String,
        required: true,
        index: true
    },
    nota: {
        type: String,
        default: "",
        trim: true
    },
    fk_id_registrado_por: {
        ref: PARTICIPANTE_ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    anulado: {
        type: Boolean,
        default: false
    },
    fecha_anulacion: {
        type: Date,
        default: null
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    }
});

pagoEspacioSchema.index({ fk_id_espacio: 1, moneda: 1, fecha: -1 });

export const PAGO_ESPACIO_COLLECTION_NAME = "pagosEspacio";
const PagoEspacio = mongoose.model(
    PAGO_ESPACIO_COLLECTION_NAME,
    pagoEspacioSchema,
    PAGO_ESPACIO_COLLECTION_NAME
);

export default PagoEspacio;
