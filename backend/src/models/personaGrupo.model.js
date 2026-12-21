import mongoose from "mongoose";
import { USUARIO_COLLECTION_NAME } from "./user.model.js";
import { GRUPO_CUENTAS_CLARAS_COLLECTION_NAME } from "./grupoCuentasClaras.model.js";

/* Persona que participa de un grupo de Cuentas Claras.
   Puede estar vinculada a un usuario registrado de la API (fk_id_usuario)
   o ser una persona "invitada" creada solo con nombre/email. */
const personaGrupoSchema = new mongoose.Schema({
    fk_id_grupo: {
        ref: GRUPO_CUENTAS_CLARAS_COLLECTION_NAME,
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
    /* Color de la paleta compartida para identificar a la persona en pildoras y graficos */
    color: {
        type: String,
        default: "",
        trim: true
    },
    fk_id_usuario: {
        ref: USUARIO_COLLECTION_NAME,
        type: mongoose.Schema.Types.ObjectId,
        default: null,
        index: true
    },
    fecha_creacion: {
        type: Date,
        default: Date.now
    }
});

export const PERSONA_GRUPO_COLLECTION_NAME = "personasGrupo";
const PersonaGrupo = mongoose.model(PERSONA_GRUPO_COLLECTION_NAME, personaGrupoSchema, PERSONA_GRUPO_COLLECTION_NAME);

export default PersonaGrupo;
