import connectMongoDB from "./config/mongoDB.config.js";
import express from 'express';
import { crearMembresia } from "./repository/membresias.repository.js";
import { crearMensaje } from "./repository/mensaje.repository.js";
import statusRouter from "./routes/status.router.js";
import productsRouter from "./routes/product.router.js";
import ENVIRONMENT from "./config/environment.config.js";
import authRouter from "./routes/authetication.router.js";
import workspaceRouter from "./routes/workspace.router.js";
import listaRouter from "./routes/lista.router.js";
import responsableEventoRouter from "./routes/responsableEvento.router.js";
import plantillaRouter from "./routes/plantilla.router.js";
import cuentasClarasRouter from "./routes/cuentasClaras.router.js";
import mailerTransport from "./config/mailer.config.js";
import ServerError from "./utils/serverError.utils.js";
import cors from 'cors'

crearMensaje("Hola, primer mensaje", '6afb0f2549fbc6d4738214b1','6afda8c7ad23eb5d36bddae7')
connectMongoDB()

//Se crea la api de express

const app = express()
app.use(cors())
//Habilitamos la consulta de origen cruzado

//Middelware que permite que nuestro servidor de express PUEDA recibir JSON
app.use(express.json())

app.use('/api/status', statusRouter)
app.use('/api/products', productsRouter)
app.use('/api/auth', authRouter)
app.use('/api/workspace', workspaceRouter)
app.use('/api/listas', listaRouter)
app.use('/api/responsables', responsableEventoRouter)
app.use('/api/plantillas', plantillaRouter)
app.use('/api/cuentas-claras', cuentasClarasRouter)


/* 
Este middleware se activara si algun endpoint tira error
 */
app.use(
    (error, request, response, next) =>{

        if(error instanceof ServerError){
            console.log("error esperable")
            response.status(error.status).json({
                ok: false,
                message: error.message
            })
        }
        else{
            console.log("Error inesperado")
            console.log("[SERVER ERROR]:", error.message)
            response.status(500).json({
                ok: false,
                message: "Error interno del servidor"
            })
        }
        console.log("hubo un error", error.message, error.status)
    }
)




app.listen(
    ENVIRONMENT.PORT,
    ()=> {
        console.log(`Aplicacion escuchando exitosamente el puerto ${ENVIRONMENT.PORT}`)
    }
)

/* 
En las aplicaciones existen dos tipos de errores:

    Los errores esperables
        Tenemos codigos de status
            EJ:
                No se encuentra cierto recurso 404
                No se está autorizado 401
                Consultaste muchas veces 429
                El servidor no se pudo conectar con otro servicio 503
    Los errores inesperados
        No hay codigo de status, porque justamente no fueron previstos
            EJ:
                Error de tipeo
                Un env mal cargado
                Una funcion asincrona mal manejada
                
*/
