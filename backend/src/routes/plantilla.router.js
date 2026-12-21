import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import plantillaController from '../controllers/plantilla.controller.js';

const plantillaRouter = express.Router()

plantillaRouter.use(authMiddleware)

// POST /api/plantillas  (body: { lista_id } o { titulo, descripcion?, tipo?, items })
plantillaRouter.post(
    '/',
    plantillaController.create
)

// GET /api/plantillas?buscar=texto&tipo=compra|general
plantillaRouter.get(
    '/',
    plantillaController.getAll
)

// POST /api/plantillas/:plantilla_id/clonar  (crea una lista nueva propia del usuario)
plantillaRouter.post(
    '/:plantilla_id/clonar',
    plantillaController.clonar
)

// POST /api/plantillas/:plantilla_id/sugerencias
plantillaRouter.post(
    '/:plantilla_id/sugerencias',
    plantillaController.createSugerencia
)

// GET /api/plantillas/:plantilla_id/sugerencias?estado=pendiente|aceptada|rechazada
plantillaRouter.get(
    '/:plantilla_id/sugerencias',
    plantillaController.getSugerencias
)

// PATCH /api/plantillas/:plantilla_id/sugerencias/:sugerencia_id/aceptar
plantillaRouter.patch(
    '/:plantilla_id/sugerencias/:sugerencia_id/aceptar',
    plantillaController.aceptarSugerencia
)

// PATCH /api/plantillas/:plantilla_id/sugerencias/:sugerencia_id/rechazar
plantillaRouter.patch(
    '/:plantilla_id/sugerencias/:sugerencia_id/rechazar',
    plantillaController.rechazarSugerencia
)

// DELETE /api/plantillas/:plantilla_id/sugerencias/:sugerencia_id
plantillaRouter.delete(
    '/:plantilla_id/sugerencias/:sugerencia_id',
    plantillaController.eliminarSugerencia
)

// GET /api/plantillas/:plantilla_id
plantillaRouter.get(
    '/:plantilla_id',
    plantillaController.getById
)

// PUT /api/plantillas/:plantilla_id (solo creador)
plantillaRouter.put(
    '/:plantilla_id',
    plantillaController.update
)

// DELETE /api/plantillas/:plantilla_id (solo creador)
plantillaRouter.delete(
    '/:plantilla_id',
    plantillaController.remove
)

export default plantillaRouter
