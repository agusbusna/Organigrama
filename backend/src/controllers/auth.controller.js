/* 
La capa de controlar es la capa de la Api donde se maneja la recepcion y envio de datos
Basicamente es la funcion que asociamos al endpoint de express

Sintaxis:
    randomRouter.get('/', authMiddlaware, authController.randomGet)
*/

import ENVIRONMENT from "../config/environment.config.js"
import mailerTransport from "../config/mailer.config.js"
import { actualizarUsuarioPorId, buscarUsuarioPorEmail, buscarUsuarioPorId, crearUsuario } from "../repository/user.repository.js"
import ServerError from "../utils/serverError.utils.js"
import { validarEmail, validarStringRequerido } from "../utils/validations.utils.js"
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'


class AuthController {
    async register (request, response) {

        const { name, email, password } = request.body

        if (!validarStringRequerido(email)) {
            throw new ServerError("El campo mail es requerido", 400)
        }

        if (!validarEmail(email)) {
            throw new ServerError("El campo mail debe tener un formato valido", 400)
        }

        if (!validarStringRequerido(name)) {
            throw new ServerError("El campo nombre es requerido", 400)
        }

        if (!validarStringRequerido(password)) {
            throw new ServerError("El campo password es requerido", 400)
        }

        const usuarioExistente = await buscarUsuarioPorEmail(email)

        if (usuarioExistente) {
            throw new ServerError('Ya existe un usuario asociado a ese mail', 409)
        }

        const hashedPassword = await bcrypt.hash(password, 12)

        const usuarioCreado = await crearUsuario(name, email, hashedPassword)

        const token_de_verificacion = jwt.sign(
            {
                email: email,
                id: usuarioCreado._id
            },
            ENVIRONMENT.JWT_SECRET_KEY
        )

        await mailerTransport.sendMail({
            to: email,
            from: ENVIRONMENT.GM_USERNAME,
            subject: "Verifica tu correo electronico",
            html: `
                    <h1>Verifica tu correo electronico</h1>
                    <a href='${ENVIRONMENT.URL_BACKEND}/api/auth/verify-email/${token_de_verificacion}'>Click aqui</a>
                `
        })


        return response.status(201).json({
            ok: true,
            message: "El usuario ha sido registrado con éxito",
            data: {
                uster_created: {
                    id: usuarioCreado._id,
                    name: usuarioCreado.name,
                    email: usuarioCreado.email
                },
                id_created: usuarioCreado._id
            }
        })
    }

    async login (request, response) {
        const { email, password } = request.body

        if (!validarStringRequerido(email)) {
            throw new ServerError("Email es un valor requerido", 400)
        }

        if (!validarEmail(email)) {
            throw new ServerError("El email no tiene un formato válido", 400)
        }

        if (!validarStringRequerido(password)) {
            throw new ServerError("password es un valor requerido", 400)
        }

        const usuario = await buscarUsuarioPorEmail(email)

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
            name: usuario.name,
            fecha_creacion: usuario.fecha_creacion,
            id: usuario._id
        }

        /* Firmar un jsonwebtoken 
        un JSONWEBTOKEN es un objeto de JS pasado  a JSON y luego pasado a base64 (formato de codificacion), a su vez este token estará firmado por medio de una clave encriptada, o sea q la info es publica pero la gracia es que está FIRMADA, es decir que podemos verificar su autoria
        
        .sign recibe:
            1. contenido (un objeto de JS con los datos a guardar en sesion)
            2. clave
        */
        const access_token = jwt.sign(
            datos_sesion,
            ENVIRONMENT.JWT_SECRET_KEY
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

        return response.status(200).json({
            ok: true,
            message: "Email verificado correctamente"
        })
    }
}

const authController = new AuthController()
export default authController