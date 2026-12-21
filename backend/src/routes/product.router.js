import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import productController from '../controllers/product.controller.js';


const productsRouter = express.Router()


//Crear producto
productsRouter.post(
    '/',
    authMiddleware,
    productController.create
)

//Eliminar producto
productsRouter.delete(
    '/:product_id',
    productController.remove
)


//Buscar producto por id
productsRouter.get(
    '/:product_id',
    productController.getById
)

//Filtrar productos: max_price, min_price, search_term
productsRouter.get(
    '/',
    productController.getAll
)

//Actualizar producto por id
productsRouter.put(
    '/:product_id',
    productController.update
)

export default productsRouter
