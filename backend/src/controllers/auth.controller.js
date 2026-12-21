/* 
La capa de controlar es la capa de la Api donde se maneja la recepcion y envio de datos
Basicamente es la funcion que asociamos al endpoint de express

Sintaxis:
    randomRouter.get('/', authMiddlaware, authController.randomGet)
*/

import ENVIRONMENT from "../config/environment.config.js"
import mailerTransport from "../config/mailer.config.js"
import { actualizarUsuarioPorId, buscarUsuarioPorEmailInsensible, buscarUsuarioPorId, crearUsuario } from "../repository/user.repository.js"
import { vincularParticipacionesPorEmail } from "../repository/participanteEspacio.repository.js"
import ServerError from "../utils/serverError.utils.js"
import { normalizarEmail, validarEmail, validarStringRequerido } from "../utils/validations.utils.js"
import { ASUNTO_EMAIL_VERIFICACION, construirHtmlEmailVerificacion } from "../utils/email.utils.js"
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'

const EXPIRACION_TOKEN_VERIFICACION = "24h"
const EXPIRACION_TOKEN_SESION = "7d"
const TIPO_TOKEN_VERIFICACION = "verificacion"
const TIPO_TOKEN_SESION = "sesion"

function validarEmailRequerido(email, {
    mensajeRequerido = "El campo mail es requerido",
    mensajeFormato = "El campo mail debe tener un formato valido"
} = {}) {
    if (!validarStringRequerido(email)) {
        throw new ServerError(mensajeRequerido, 400)
    }

    if (!validarEmail(email)) {
        throw new ServerError(mensajeFormato, 400)
    }

    return normalizarEmail(email)
}


async function enviarEmailDeVerificacion(email, usuarioId) {
    const token_de_verificacion = jwt.sign(
        {
            email: email,
            id: usuarioId,
            tipo: TIPO_TOKEN_VERIFICACION
        },
        ENVIRONMENT.JWT_SECRET_KEY,
        { expiresIn: EXPIRACION_TOKEN_VERIFICACION }
    )

    const urlVerificacion = `${ENVIRONMENT.URL_BACKEND}/api/auth/verify-email/${token_de_verificacion}`

    await mailerTransport.sendMail({
        to: email,
        from: ENVIRONMENT.GM_USERNAME,
        subject: ASUNTO_EMAIL_VERIFICACION,
        html: construirHtmlEmailVerificacion(urlVerificacion)
    })
}


class AuthController {
    async register (request, response) {

        const { name, email, password } = request.body

        const emailNormalizado = validarEmailRequerido(email)

        if (!validarStringRequerido(name)) {
            throw new ServerError("El campo nombre es requerido", 400)
        }

        if (!validarStringRequerido(password)) {
            throw new ServerError("El campo password es requerido", 400)
        }

        const usuarioExistente = await buscarUsuarioPorEmailInsensible(emailNormalizado)

        if (usuarioExistente) {
            throw new ServerError('Ya existe un usuario asociado a ese mail', 409)
        }

        const hashedPassword = await bcrypt.hash(password, 12)

        const usuarioCreado = await crearUsuario(name, emailNormalizado, hashedPassword)

        try {
            await enviarEmailDeVerificacion(emailNormalizado, usuarioCreado._id)
        } catch (error) {
            /* La cuenta ya quedo creada; el usuario puede pedir el reenvio desde /resend-verification-email */
            console.log('No se pudo enviar el email de verificacion:', error.message)
        }


        return response.status(201).json({
            ok: true,
            message: "El usuario ha sido registrado con éxito",
            data: {
                uster_created: {
                    id: usuarioCreado._id,
                    name: usuarioCreado.nombre,
                    email: usuarioCreado.email
                },
                id_created: usuarioCreado._id
            }
        })
    }

    async login (request, response) {
        const { email, password } = request.body

        const emailNormalizado = validarEmailRequerido(email, {
            mensajeRequerido: "Email es un valor requerido",
            mensajeFormato: "El email no tiene un formato válido"
        })

        if (!validarStringRequerido(password)) {
            throw new ServerError("password es un valor requerido", 400)
        }

        const usuario = await buscarUsuarioPorEmailInsensible(emailNormalizado)

        if (!usuario) {
            throw new ServerError("Mail o contraseña incorrecta", 401)
        }

        if(!usuario.email_verificado){
            throw new ServerError('Cuenta no verificada, verifica tu correo electronico', 403)
        }

        const esLaContraseniaCorrecta = await bcrypt.compare(password, usuario.password)

        if (!esLaContraseniaCorrecta) {
            throw new ServerError("Mail o contraseña incorrecta", 401)
        }

        /* Estos datos se guardaran en la credencial de acceso
        IMPORTANTE: no colocar datos sensibles */
        const datos_sesion = {
            email: usuario.email,
            name: usuario.nombre,
            fecha_creacion: usuario.fecha_creacion,
            id: usuario._id,
            tipo: TIPO_TOKEN_SESION
        }

        /* Firmar un jsonwebtoken 
        un JSONWEBTOKEN es un objeto de JS pasado  a JSON y luego pasado a base64 (formato de codificacion), a su vez este token estará firmado por medio de una clave encriptada, o sea q la info es publica pero la gracia es que está FIRMADA, es decir que podemos verificar su autoria
        
        .sign recibe:
            1. contenido (un objeto de JS con los datos a guardar en sesion)
            2. clave
        */
        const access_token = jwt.sign(
            datos_sesion,
            ENVIRONMENT.JWT_SECRET_KEY,
            { expiresIn: EXPIRACION_TOKEN_SESION }
        )

        return response.status(200).json({
            ok: true,
            message: "Sesion iniciada con éxito",
            data: {
                access_token
            }
        })
    }

    async verifyEmail (request, response) {
        const { verification_token } = request.params

        let datos_token

        try {
            datos_token = jwt.verify(verification_token, ENVIRONMENT.JWT_SECRET_KEY)
        } catch (error) {
            if (
                error instanceof jwt.JsonWebTokenError //Token invalido
                ||
                error instanceof jwt.TokenExpiredError  //Token expirado
                ||
                error instanceof jwt.NotBeforeError //Token con fecha invalida
            ) {
                throw new ServerError("Token invalido", 401)
            }

            throw error
        }

        /* Los tokens nuevos llevan tipo: "verificacion". Los generados antes de agregar
           ese campo no lo traen, pero siguen siendo validos si su firma es correcta. */
        if (datos_token.tipo && datos_token.tipo !== TIPO_TOKEN_VERIFICACION) {
            throw new ServerError("Token invalido", 401)
        }

        const usuario = await buscarUsuarioPorId(datos_token.id)

        if (!usuario) {
            throw new ServerError("Usuario no encontrado", 404)
        }

        if (usuario.email_verificado) {
            throw new ServerError("Esta cuenta ya ha sido verificada anteriormente", 409)
        }

        await actualizarUsuarioPorId(
            usuario._id,
            {
                email_verificado: true
            }
        )

        /* Si el usuario ya figuraba como invitado con ese email en algun Espacio, lo vincula */
        await vincularParticipacionesPorEmail(usuario._id, usuario.email)

        return response.status(200).json({
            ok: true,
            message: "Email verificado correctamente"
        })
    }

    async resendVerificationEmail (request, response) {
        const { email } = request.body

        const emailNormalizado = validarEmailRequerido(email)

        const usuario = await buscarUsuarioPorEmailInsensible(emailNormalizado)

        if (usuario && !usuario.email_verificado) {
            try {
                await enviarEmailDeVerificacion(usuario.email, usuario._id)
            } catch (error) {
                /* Respondemos igual de forma generica para no exponer si la cuenta existe */
                console.log('No se pudo reenviar el email de verificacion:', error.message)
            }
        }

        return response.status(200).json({
            ok: true,
            message: "Te enviaremos un mail con los pasos para verificar tu cuenta"
        })
    }
}

const authController = new AuthController()
export default authController