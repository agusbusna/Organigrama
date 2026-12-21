import Lista from "../models/lista.model.js";

/* Al leer listas para mostrar se popular el creador, los usuarios con los que se compartio
   y los responsables de cada item (listas de evento) */
const POPULATE_LISTA = [
    { path: "fk_id_creador", select: "nombre email" },
    { path: "compartidos.fk_id_usuario", select: "nombre email" },
    { path: "items.responsables.fk_id_responsable", select: "nombre color" }
];

/* Devuelve las listas propias del usuario y aquellas que otro usuario le compartio */
export async function obtenerListasPorUsuario(usuario_id) {
    return await Lista
        .find({
            $or: [
                { fk_id_creador: usuario_id },
                { "compartidos.fk_id_usuario": usuario_id }
            ]
        })
        .sort({ fecha_actualizacion: -1, fecha_creacion: -1 })
        .populate(POPULATE_LISTA)
        .lean();
}

/* Documento sin popular: ideal para operar y guardar */
export async function obtenerListaPorId(lista_id) {
    return await Lista.findById(lista_id);
}

/* Documento con creador y compartidos populados: ideal para serializar respuestas */
export async function obtenerListaPobladaPorId(lista_id) {
    return await Lista.findById(lista_id).populate(POPULATE_LISTA).lean();
}

export async function crearLista(datos) {
    return await Lista.create(datos);
}

export async function actualizarListaPorId(lista_id, datos_actualizados) {
    return await Lista.findByIdAndUpdate(
        lista_id,
        datos_actualizados,
        { returnDocument: "after" }
    );
}

export async function eliminarListaPorId(lista_id) {
    await Lista.findByIdAndDelete(lista_id);
}

export async function guardarLista(lista) {
    return await lista.save();
}
