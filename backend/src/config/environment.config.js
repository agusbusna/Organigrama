/* 
Leer las variabels de entorno, guardarlas y exportarlas para todo el proyecto
*/


//(npm install dotenv)
import dotenv from 'dotenv'

//Leer las variables de entorno y se cargan en process.env

dotenv.configDotenv()


//Guardamos en un objeto comun los varoles de las variables de entorno
const ENVIRONMENT ={
    MONGO_DB_URL: process.env.MONGO_DB_URL,
    MONGO_DB_NAME:process.env.MONGO_DB_NAME,
    PORT: process.env.PORT,
    JWT_SECRET_KEY: process.env.JWT_SECRET_KEY,
    GM_PASSWORD: process.env.GM_PASSWORD,
    GM_USERNAME: process.env.GM_USERNAME,
    URL_BACKEND: process.env.URL_BACKEND,
    CORS_ORIGINS: process.env.CORS_ORIGINS
}

export default ENVIRONMENT