import mongoose from "mongoose";

/* Responsable de una lista de evento (ej. "Agus", "Sofi").
   Es una entidad simple y global que se reutiliza entre listas.
   nombre_normalizado (minusculas y espacios colapsados) evita duplicados. */
const responsableEventoSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: true,
        trim: true
    },
    nombre_normalizado: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    /* Color de la paleta compartida para identificar al responsable en pildoras y pestañas */
    color: {
        type: String,
        default: "",
        trim: true
    }
});

export const RESPONSABLE_EVENTO_COLLECTION_NAME = "responsables_evento";
const ResponsableEvento = mongoose.model(
    RESPONSABLE_EVENTO_COLLECTION_NAME,
    responsableEventoSchema,
    RESPONSABLE_EVENTO_COLLECTION_NAME
);

export default ResponsableEvento;
