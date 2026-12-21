import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { PLANTILLA_COLLECTION_NAME, itemPlantillaSchema } from "./plantilla.model.js";

/* Una sugerencia propone reemplazar algunos campos de la plantilla.
   Solo los campos presentes en "propuesta" se aplican si el creador la acepta.
   items usa default undefined para poder distinguir "no propongo cambios en items"
   de "propongo una lista de items vacia". */
const propuestaSchema = new mongoose.Schema({
    titulo: {
        type: String,
        trim: true
    },
    descripcion: {
        type: String,
        trim: true
    },
    items: {
        type: [itemPlantillaSchema],
        default: undefined
    }
}, { _id: false });

const sugerenciaPlantillaSchema = new mongoose.Schema({
    fk_id_plantilla: {
        ref: PLANTILLA_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    fk_id_usuario: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    comentario: {
        type: String,
        default: "",
        trim: true
    },
    propuesta: {
        type: propuestaSchema,
        required: true
    },
    estado: {
        type: String,
        enum: ["pendiente", "aceptada", "rechazada"],
        default: "pendiente"
    },
    respuesta: {
        type: String,
        default: "",
        trim: true
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    },
    fecha_respuesta: {
        type: Date,
        default: null
    }
});

export const SUGERENCIA_PLANTILLA_COLLECTION_NAME = "sugerenciasPlantilla";
const SugerenciaPlantilla = mongoose.model(
    SUGERENCIA_PLANTILLA_COLLECTION_NAME,
    sugerenciaPlantillaSchema,
    SUGERENCIA_PLANTILLA_COLLECTION_NAME
);

export default SugerenciaPlantilla;
