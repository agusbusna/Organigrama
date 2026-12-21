/* 

    Los repositories es una capa del servidor que tendrá la responsabilidad de interactuar con la DB

*/
import Usuario from "../models/user.model.js"
import { escaparRegex, normalizarEmail } from "../utils/validations.utils.js"


export async function crearUsuario (nombre, email, password){
    return await Usuario.create({
        nombre: nombre,
        email: normalizarEmail(email),
        password: password
    })
}

export async function buscarUsuarioPorEmail(email){
    return await Usuario.findOne({email: email}).lean()
}

/* Busca un usuario por email sin distinguir mayusculas/minusculas */
export async function buscarUsuarioPorEmailInsensible(email){
    const regex = new RegExp(`^${escaparRegex(String(email).trim())}$`, "i")
    return await Usuario.findOne({ email: regex }).lean()
}

export async function buscarUsuarioPorId (usuario_id){
    return await Usuario.findById(usuario_id).lean()
}

export async function eliminarUsuarioPorId(usuario_id){
    await Usuario.findByIdAndDelete(usuario_id)
}

export async function actualizarUsuarioPorId(usuario_id, datosActualizados){
    return await Usuario.findByIdAndUpdate(
        usuario_id, 
        datosActualizados, 
        { new: true }) //Devuelve el dato actualizado
}

export async function obtenerUsuarios(){
    return await Usuario.find()
}