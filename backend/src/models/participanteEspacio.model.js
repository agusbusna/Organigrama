import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { ESPACIO_COLLECTION_NAME } from "./espacio.model.js";

export const ROLES_ESPACIO = ["organizador", "participante"];

/* Participante de un Espacio.
   Puede ser un usuario registrado (fk_id_usuario != null) o un invitado sin cuenta.
   Se usa baja logica (activo: false) para conservar el historial de gastos e items. */
const participanteEspacioSchema = new mongoose.Schema({
    fk_id_espacio: {
        ref: ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        default: "",
        trim: true,
        lowercase: true
    },
    color: {
        type: String,
        default: "",
        trim: true
    },
    rol: {
        type: String,
        enum: ROLES_ESPACIO,
        default: "participante",
        required: true
    },
    fk_id_usuario: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null,
        index: true
    },
    activo: {
        type: Boolean,
        default: true,
        index: true
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    }
});

participanteEspacioSchema.index({ fk_id_espacio: 1, fk_id_usuario: 1 });

export const PARTICIPANTE_ESPACIO_COLLECTION_NAME = "participantesEspacio";
const ParticipanteEspacio = mongoose.model(
    PARTICIPANTE_ESPACIO_COLLECTION_NAME,
    participanteEspacioSchema,
    PARTICIPANTE_ESPACIO_COLLECTION_NAME
);

export default ParticipanteEspacio;
