/* 
Con esto creamos un nuevo tipo de error, los errores esperables del servidor cuya diferencia
fundamental sera el codigo de status.
*/

class ServerError extends Error{
    constructor(message, status){
        super(message)
        this.status = status
    }
}

export default ServerError