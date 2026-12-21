import express from 'express'
import cors from 'cors'
import ENVIRONMENT from './config/environment.config.js'
import connectMongoDB from './config/mongoDB.config.js'
import statusRouter from './routes/status.router.js'
import productsRouter from './routes/product.router.js'
import authRouter from './routes/authetication.router.js'
import workspaceRouter from './routes/workspace.router.js'
import listaRouter from './routes/lista.router.js'
import responsableEventoRouter from './routes/responsableEvento.router.js'
import plantillaRouter from './routes/plantilla.router.js'
import cuentasClarasRouter from './routes/cuentasClaras.router.js'
import espacioRouter from './routes/espacio.router.js'
import invitacionRouter from './routes/invitacion.router.js'
import ServerError from './utils/serverError.utils.js'

/*
    Origenes permitidos para CORS.
    Se configuran en CORS_ORIGINS separados por coma.
    Si la variable esta vacia se permite cualquier origen (util en desarrollo).
*/
const origenesPermitidos = (ENVIRONMENT.CORS_ORIGINS || '')
    .split(',')
    .map((origen) => origen.trim().replace(/\/+$/, ''))
    .filter(Boolean)

const app = express()

app.use(
    cors(origenesPermitidos.length > 0 ? { origin: origenesPermitidos } : {})
)

/* Middleware que permite que el servidor de express pueda recibir JSON */
app.use(express.json())

/* Estado del servicio: no depende de la base de datos */
app.use('/api/status', statusRouter)

/*
    En Vercel la aplicacion corre como una unica funcion serverless y la
    instancia se reutiliza entre peticiones. connectMongoDB cachea la conexion
    para no abrir una nueva en cada request.
*/
app.use(async (request, response, next) => {
    try {
        await connectMongoDB()
        next()
    } catch (error) {
        next(error)
    }
})

app.use('/api/products', productsRouter)
app.use('/api/auth', authRouter)
app.use('/api/workspace', workspaceRouter)
app.use('/api/listas', listaRouter)
app.use('/api/responsables', responsableEventoRouter)
app.use('/api/plantillas', plantillaRouter)
app.use('/api/cuentas-claras', cuentasClarasRouter)
app.use('/api/espacios', espacioRouter)
app.use('/api/invitaciones', invitacionRouter)

/* Cualquier ruta no registrada responde JSON en lugar del HTML por defecto de Express */
app.use((request, response) => {
    return response.status(404).json({
        ok: false,
        message: 'Ruta no encontrada'
    })
})

/*
    Middleware de errores.
    Los errores esperables (ServerError) responden con su status.
    Cualquier otro error responde 500 sin filtrar detalles internos.
*/
app.use((error, request, response, next) => {
    if (response.headersSent) {
        return next(error)
    }

    if (error instanceof ServerError) {
        console.log('error esperable:', error.message)
        return response.status(error.status).json({
            ok: false,
            message: error.message
        })
    }

    console.log('Error inesperado')
    console.log('[SERVER ERROR]:', error.message)
    return response.status(500).json({
        ok: false,
        message: 'Error interno del servidor'
    })
})

export default app
