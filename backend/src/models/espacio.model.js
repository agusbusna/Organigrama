import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { GRUPO_CUENTAS_CLARAS_COLLECTION_NAME } from "./grupoCuentasClaras.model.js";

export const TIPOS_ESPACIO = ["viaje", "evento", "convivencia", "compra", "otro"];

const espacioSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    tipo: {
        type: String,
        enum: TIPOS_ESPACIO,
        default: "otro",
        required: true
    },
    fecha_inicio: {
        type: Date,
        default: null
    },
    fecha_fin: {
        type: Date,
        default: null
    },
    categorias_gasto: {
        type: [String],
        default: []
    },
    fk_id_creador: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    /* Referencia opcional si el Espacio se creó importando un grupo legacy de Cuentas Claras */
    fk_id_grupo_origen: {
        ref: GRUPO_CUENTAS_CLARAS_COLLECTION_NAME,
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

export const ESPACIO_COLLECTION_NAME = "espacios";
const Espacio = mongoose.model(ESPACIO_COLLECTION_NAME, espacioSchema, ESPACIO_COLLECTION_NAME);

export default Espacio;
