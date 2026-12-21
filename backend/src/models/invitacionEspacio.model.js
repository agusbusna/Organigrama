import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { ESPACIO_COLLECTION_NAME } from "./espacio.model.js";

/* Link de invitacion a un Espacio. Se guarda un hash SHA-256 del token
   (nunca el token en texto plano) y puede revocarse en cualquier momento. */
const invitacionEspacioSchema = new mongoose.Schema({
    fk_id_espacio: {
        ref: ESPACIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    token_hash: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    etiqueta: {
        type: String,
        default: "",
        trim: true
    },
    revocada: {
        type: Boolean,
        default: false
    },
    fecha_revocacion: {
        type: Date,
        default: null
    },
    fecha_expiracion: {
        type: Date,
        default: null
    },
    usos: {
        type: Number,
        default: 0
    },
    fk_id_creador: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    }
});

export const INVITACION_ESPACIO_COLLECTION_NAME = "invitacionesEspacio";
const InvitacionEspacio = mongoose.model(
    INVITACION_ESPACIO_COLLECTION_NAME,
    invitacionEspacioSchema,
    INVITACION_ESPACIO_COLLECTION_NAME
);

export default InvitacionEspacio;
