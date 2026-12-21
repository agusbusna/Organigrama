import app from './app.js'
import connectMongoDB from './config/mongoDB.config.js'
import ENVIRONMENT from './config/environment.config.js'

/*
    Entrypoint para desarrollo local y para cualquier host que ejecute un
    servidor Node tradicional (Render, Railway, una VM, etc.).

    En Vercel no se usa este archivo: Vercel detecta Express en src/app.js y
    ejecuta la app como funcion serverless, sin llamar a app.listen().
*/

connectMongoDB().catch((error) => {
    console.log('Error al conectar MongoDB:', error.message)
})

const PORT = ENVIRONMENT.PORT || 8080

app.listen(PORT, () => {
    console.log(`Aplicacion escuchando exitosamente el puerto ${PORT}`)
})
