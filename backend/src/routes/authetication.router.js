import express from 'express';
import authController from '../controllers/auth.controller.js';

const authRouter = express.Router()


authRouter.post(
    '/register',
    authController.register)

//POST /api/auth/login
//body: {mail, password}

/* 
    Verificar
        mail
        contraseña
    Buscar emial por usuario
    y si existe comparar la password con el hash guardado en DB

*/

authRouter.post(
    '/login',
    authController.login)

authRouter.get(
    '/verify-email/:verification_token',
    authController.verifyEmail)

authRouter.post(
    '/resend-verification-email',
    authController.resendVerificationEmail)


export default authRouter

/* 
GET /api/auth/verify-email/:verification_token
request.params va a tener el sig formato {verification_token: string}
1. Verificar que el token sea valido
2. Tomar el id del token o el email y buscar al usuario en la DB (sino existe es error)
3. Verificar que el usuario no tenga ya su cuenta verificada (sino error de ya verificado)
4. Modificar la propiedad email_verificado a true y responder con exito
*/
