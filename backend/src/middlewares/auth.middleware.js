import jwt from "jsonwebtoken"
import ENVIRONMENT from "../config/environment.config.js"
import ServerError from "../utils/serverError.utils.js"

const TIPO_TOKEN_SESION = "sesion"

function authMiddleware(request, response, next) {
    const authorization_header = request.headers.authorization

    if (!authorization_header || !authorization_header.startsWith("Bearer ")) {
        return next(new ServerError("No hay credenciales de acceso", 401))
    }

    const access_token = authorization_header.slice(7).trim()

    if (!access_token) {
        return next(new ServerError("No hay credenciales de acceso", 401))
    }

    try {
        /* Verifica que la firma del token sea igual a la clave secreta del servidor */
        const datos_sesion = jwt.verify(access_token, ENVIRONMENT.JWT_SECRET_KEY)

        if (datos_sesion.tipo !== TIPO_TOKEN_SESION) {
            throw new ServerError("Token invalido", 401)
        }

        /* Guardamos los datos de sesion en la request */
        request.user = datos_sesion

        next()
    } catch (error) {
        if (
            error instanceof jwt.JsonWebTokenError //Token invalido
            || error instanceof jwt.TokenExpiredError //Token expirado
            || error instanceof jwt.NotBeforeError //Token con fecha invalida
        ) {
            return next(new ServerError("Token invalido", 401))
        }

        return next(error)
    }
}

export default authMiddleware
