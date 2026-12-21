import Lista from "../models/lista.model.js";

const POPULATE_LISTA = [
    { path: "fk_id_creador", select: "nombre email" },
    { path: "compartidos.fk_id_usuario", select: "nombre email" },
    { path: "items.responsables.fk_id_responsable", select: "nombre color" },
    { path: "items.responsables.fk_id_participante", select: "nombre color rol activo fk_id_usuario" }
];

/* Listas propias o compartidas con el usuario (incluye sueltas y de sus espacios) */
export async function obtenerListasPorUsuario(usuario_id, { soloSueltas = false } = {}) {
    const filtro = {
        $or: [
            { fk_id_creador: usuario_id },
            { "compartidos.fk_id_usuario": usuario_id }
        ]
    };

    if (soloSueltas) {
        filtro.$and = [
            {
                $or: [
                    { fk_id_espacio: null },
                    { fk_id_espacio: { $exists: false } }
                ]
            }
        ];
    }

    return await Lista
        .find(filtro)
        .sort({ fecha_actualizacion: -1, fecha_creacion: -1 })
        .populate(POPULATE_LISTA)
        .lean();
}

export async function obtenerListasPorEspacio(espacio_id) {
    return await Lista
        .find({ fk_id_espacio: espacio_id })
        .sort({ fecha_actualizacion: -1, fecha_creacion: -1 })
        .populate(POPULATE_LISTA)
        .lean();
}

export async function obtenerListaPorId(lista_id) {
    return await Lista.findById(lista_id);
}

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
