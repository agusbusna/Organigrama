import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import listaController from '../controllers/lista.controller.js';
import plantillaController from '../controllers/plantilla.controller.js';

const listaRouter = express.Router()

listaRouter.use(authMiddleware)

// POST /api/listas
listaRouter.post(
    '/',
    listaController.create
)

// GET /api/listas?tipo=compra|general&estado=pendiente|en_proceso|completada&buscar=texto
listaRouter.get(
    '/',
    listaController.getAll
)

// POST /api/listas/:lista_id/guardar-como-plantilla
listaRouter.post(
    '/:lista_id/guardar-como-plantilla',
    plantillaController.createFromLista
)

// GET /api/listas/:lista_id/para-cargar (segunda instancia de la lista)
listaRouter.get(
    '/:lista_id/para-cargar',
    listaController.getParaCargar
)

// POST /api/listas/:lista_id/reiniciar (botón "Reutilizar": desmarca todos los checks)
listaRouter.post(
    '/:lista_id/reiniciar',
    listaController.reiniciar
)

// POST /api/listas/:lista_id/cargar-de-nuevo (desmarca solo los checks de "Cargar")
listaRouter.post(
    '/:lista_id/cargar-de-nuevo',
    listaController.cargarDeNuevo
)

// GET /api/listas/:lista_id/compartidos (solo creador)
listaRouter.get(
    '/:lista_id/compartidos',
    listaController.getCompartidos
)

// POST /api/listas/:lista_id/compartidos  body: { email, permiso: "editar" | "agregar" } (solo creador)
listaRouter.post(
    '/:lista_id/compartidos',
    listaController.addCompartido
)

// PUT /api/listas/:lista_id/compartidos/:usuario_id  body: { permiso } (solo creador)
listaRouter.put(
    '/:lista_id/compartidos/:usuario_id',
    listaController.updateCompartido
)

// DELETE /api/listas/:lista_id/compartidos/:usuario_id (solo creador)
listaRouter.delete(
    '/:lista_id/compartidos/:usuario_id',
    listaController.removeCompartido
)

// POST /api/listas/:lista_id/items
listaRouter.post(
    '/:lista_id/items',
    listaController.addItem
)

// PUT /api/listas/:lista_id/items/:item_id
listaRouter.put(
    '/:lista_id/items/:item_id',
    listaController.updateItem
)

// DELETE /api/listas/:lista_id/items/:item_id
listaRouter.delete(
    '/:lista_id/items/:item_id',
    listaController.removeItem
)

// PATCH /api/listas/:lista_id/items/:item_id/check  body: { etapa: 1 | 2, valor?: boolean }
listaRouter.patch(
    '/:lista_id/items/:item_id/check',
    listaController.checkItem
)

// GET /api/listas/:lista_id
listaRouter.get(
    '/:lista_id',
    listaController.getById
)

// PUT /api/listas/:lista_id
listaRouter.put(
    '/:lista_id',
    listaController.update
)

// DELETE /api/listas/:lista_id
listaRouter.delete(
    '/:lista_id',
    listaController.remove
)

export default listaRouter
