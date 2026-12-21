import mongoose from 'mongoose'
import ENVIRONMENT from './environment.config.js'

/*
    En serverless (Vercel) el proceso se reutiliza entre peticiones.
    Cacheamos la promesa de conexion en globalThis para no abrir una conexion
    nueva en cada request. Si la conexion falla, se limpia el cache para que
    la siguiente peticion vuelva a intentar.
*/
function obtenerPromesaConexion() {
    if (!globalThis.__promesaConexionMongo) {
        const url = `${ENVIRONMENT.MONGO_DB_URL}/${ENVIRONMENT.MONGO_DB_NAME}`

        globalThis.__promesaConexionMongo = mongoose
            .connect(url, {
                serverSelectionTimeoutMS: 10000,
                maxPoolSize: 10
            })
            .then((conexion) => {
                console.log('Conexión exitosa')
                return conexion
            })
            .catch((error) => {
                globalThis.__promesaConexionMongo = null
                console.log('Error al conectar MongoDB:', error.message)
                throw error
            })
    }

    return globalThis.__promesaConexionMongo
}

async function connectMongoDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection
    }

    return obtenerPromesaConexion()
}

export default connectMongoDB
