import jwt from "jsonwebtoken"
import ENVIRONMENT from "../config/environment.config.js"

function authMiddleware (request, response, next){
    
    try{
        /* 
        los token de acceso se suelen mandar por headers de autorizacion
         */
        
        const authorization_header = request.headers.authorization
    
        if(!authorization_header){
            return response.status(401).json({
                ok: false,
                message: "No hay credenciales de acceso"
            })
        }
        // authorization_header = "Bearer jasjdasjidajsdpjsjjewjwo.sads"
        const access_token = authorization_header.split(' ')[1]
    
        if(!access_token){
            return response.status(401).json({
                ok: false,
                message: "No hay credenciales de acceso"
            })
        }
    
        //Verificamos el token
        //Verifica que la firma del token sea igual a la clave secreta de nuestro server, si son iguales significaria que lo emitimos nosotros
        //Si el verifiy falla, lanza un error. Manejamos eso en el CATCH
        const datos_sesion = jwt.verify(access_token, ENVIRONMENT.JWT_SECRET_KEY)
        
        //Guardamos los datos de sesion en la misma request
        request.user = datos_sesion

        //Te lleva al siguiente controlador
        next()
    }
    catch(error){
        if(
            error instanceof jwt.JsonWebTokenError //Token invalido
            || 
            error instanceof jwt.TokenExpiredError  //Token expirado
            || 
            error instanceof jwt.NotBeforeError //Token con fecha invalida
        ){
            response.status(401).json({
                ok: false,
                message: "Token invalido"
            })
        }
        else{
            return response.status(500).json({
                ok: false,
                message: "Error interno del servidor"
            })
        }
        
    }
}

export default authMiddleware