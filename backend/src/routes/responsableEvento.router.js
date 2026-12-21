import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import responsableEventoController from '../controllers/responsableEvento.controller.js';

const responsableEventoRouter = express.Router()

responsableEventoRouter.use(authMiddleware)

// GET /api/responsables
responsableEventoRouter.get(
    '/',
    responsableEventoController.getAll
)

// POST /api/responsables  body: { nombre }
responsableEventoRouter.post(
    '/',
    responsableEventoController.create
)

// PATCH /api/responsables/:responsable_id  body: { color }
responsableEventoRouter.patch(
    '/:responsable_id',
    responsableEventoController.updateColor
)

export default responsableEventoRouter
