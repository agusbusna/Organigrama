import mongoose from "mongoose";
import ENVIRONMENT from "./environment.config.js";


async function connectMongoDB(){
    try{
        await mongoose.connect (`${ENVIRONMENT.MONGO_DB_URL}/${ENVIRONMENT.MONGO_DB_NAME}`)
        console.log("Conexión exitosa")
    }
    catch(error){
        console.log("Error al conectar MongoDB:", error.message)
    }
}

//console.log(ENVIRONMENT) solo en productivo

export default connectMongoDB