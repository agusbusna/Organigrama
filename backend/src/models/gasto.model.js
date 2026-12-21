import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { GRUPO_CUENTAS_CLARAS_COLLECTION_NAME } from "./grupoCuentasClaras.model.js";
import { PERSONA_GRUPO_COLLECTION_NAME } from "./personaGrupo.model.js";

/* Cuanto le corresponde pagar a una persona por un gasto.
   El monto se guarda ya calculado para que los balances sean deterministas. */
const participacionSchema = new mongoose.Schema({
    fk_id_persona: {
        ref: PERSONA_GRUPO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    monto: {
        type: Number,
        required: true,
        min: 0
    }
}, { _id: false });

const gastoSchema = new mongoose.Schema({
    fk_id_grupo: {
        ref: GRUPO_CUENTAS_CLARAS_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    descripcion: {
        type: String,
        required: true,
        trim: true
    },
    monto: {
        type: Number,
        required: true,
        min: 0.01
    },
    categoria: {
        type: String,
        default: "Otros",
        trim: true
    },
    fecha: {
        type: Date,
        default: Date.now
    },
    /* Persona del grupo que puso la plata */
    fk_id_pagador: {
        ref: PERSONA_GRUPO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    tipo_division: {
        type: String,
        enum: ["equitativa", "personalizada"],
        default: "equitativa"
    },
    /* Personas entre las que se divide el gasto y cuanto le toca a cada una */
    participantes: {
        type: [participacionSchema],
        default: []
    },
    fk_id_creador: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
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

gastoSchema.index({ fk_id_grupo: 1, fecha: -1 });

export const GASTO_COLLECTION_NAME = "gastos";
const Gasto = mongoose.model(GASTO_COLLECTION_NAME, gastoSchema, GASTO_COLLECTION_NAME);

export default Gasto;
