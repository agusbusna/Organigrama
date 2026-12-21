import { crearProducto, eliminarProductoPorId, obtenerProductoPorId } from "../repository/product.repository.js"
import ServerError from "../utils/serverError.utils.js"

const products = []

class ProductController {
    async create (request, response) {
        console.log("EL CLIENTE QUE QUIERE CREAR PRODUCTO ES ", request.user.nombre)

        const { title, price } = request.body

        if (!title || !price) {
            throw new ServerError("title y price son valores requeridos", 400)
        }

        if (title.length < 2) {
            throw new ServerError("title debe ser un string de más de dos caracteres", 400)
        }

        if (isNaN(price) || price <= 0) {
            throw new ServerError("price debe ser un número positivo", 400)
        }

        await crearProducto(title, price)

        return response.status(201).send({
            ok: true,
            message: "El producto fue agregado existosamente"
        })
    }

    async remove (request, response) {
        const { product_id } = request.params

        const product_to_delete = await obtenerProductoPorId(product_id)

        if (!product_to_delete) {
            throw new ServerError("Producto no encontrado", 404)
        }

        await eliminarProductoPorId(product_id)

        return response.send({
            ok: true,
            message: "Producto eliminado existosamente"
        })
    }

    async getById (request, response) {
        const { product_id } = request.params

        const product_detail = await obtenerProductoPorId(product_id)

        if (!product_detail) {
            throw new ServerError("Producto por id no encontrado", 404)
        }

        return response.send({
            ok: true,
            message: "Producto por id obtenido existosamente",
            data: {
                product_detail: product_detail
            }
        })
    }

    async getAll (request, response) {
        const { search_term, min_price, max_price } = request.query

        //Si hay precio mínimo, debe ser un numero positivo
        if (min_price && (isNaN(min_price) || Number(min_price) < 0)) {
            throw new ServerError("min_price debe ser un numero positivo", 400)
        }

        if (max_price && (isNaN(max_price) || Number(max_price) < 0)) {
            throw new ServerError("max_price debe ser un numero positivo", 400)
        }

        if (min_price && (Number(min_price) >= Number(max_price))) {
            throw new ServerError("min_price debe ser un numero menor a max_price", 400)
        }

        let filtered_products = [...products]

        if (min_price) {
            filtered_products = filtered_products.filter(product => Number(product.price) >= Number(min_price))
        }

        if (max_price) {
            filtered_products = filtered_products.filter(product => Number(product.price) <= Number(max_price))
        }

        if (search_term) {
            filtered_products = filtered_products.filter(product => product.title.toLowerCase().includes(search_term.trim().toLowerCase()))
        }

        return response.send({
            ok: true,
            message: "Lista de productos obtenida",
            data: {
                products: filtered_products
            }
        })
    }

    async update (request, response) {
        const { product_id } = request.params
        const { price, title } = request.body

        if (!product_id || product_id < 0) {
            throw new ServerError("product_id debe ser un numero positivo", 400)
        }

        if (price && (isNaN(price) || price <= 0)) {
            throw new ServerError("El precio debe ser un numero positivo", 400)
        }

        if (title && (title.length < 2)) {
            throw new ServerError("El titulo debe ser un texto de más de dos caracteres", 400)
        }

        for (let product of products) {
            if (Number(product.id) === Number(product_id)) {
                if (price) {
                    product.price = price
                }

                if (title) {
                    product.title = title
                }

                return response.send({
                    ok: true,
                    message: "Producto actualizado exitosamente"
                })
            }
        }

        throw new ServerError("Producto no encontrado", 404)
    }
}

const productController = new ProductController()
export default productController
