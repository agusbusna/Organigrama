import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";

const grupoCuentasClarasSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    descripcion: {
        type: String,
        default: "",
        trim: true
    },
    moneda: {
        type: String,
        default: "ARS",
        trim: true,
        uppercase: true
    },
    fk_id_creador: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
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

export const GRUPO_CUENTAS_CLARAS_COLLECTION_NAME = "gruposCuentasClaras";
const GrupoCuentasClaras = mongoose.model(
    GRUPO_CUENTAS_CLARAS_COLLECTION_NAME,
    grupoCuentasClarasSchema,
    GRUPO_CUENTAS_CLARAS_COLLECTION_NAME
);

export default GrupoCuentasClaras;
