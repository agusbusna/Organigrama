import { crearEspacio } from "../repository/espacioTrabajo.repository.js"
import { crearMembresia } from "../repository/membresias.repository.js"
import { validarStringRequerido } from "../utils/validations.utils.js"
import ServerError from "../utils/serverError.utils.js"

class WorkspaceController {
    async create (request, response) {
        const { title, description } = request.body

        if (!validarStringRequerido(title)) {
            throw new ServerError("El campo title es requerido", 400)
        }

        const espacioCreado = await crearEspacio(
            title.trim(),
            description
        )

        await crearMembresia(
            "dueño",
            request.user.id,
            espacioCreado._id
        )

        return response.status(201).json({
            ok: true,
            message: "Espacio de trabajo creado correctamente",
            data: {
                espacio: espacioCreado
            }
        })
    }
}

const workspaceController = new WorkspaceController()
export default workspaceController
