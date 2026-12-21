import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import grupoCuentasClarasController from '../controllers/grupoCuentasClaras.controller.js';
import gastoCuentasClarasController from '../controllers/gastoCuentasClaras.controller.js';

const cuentasClarasRouter = express.Router()

cuentasClarasRouter.use(authMiddleware)

/* ---------- Grupos ---------- */

// POST /api/cuentas-claras/grupos
cuentasClarasRouter.post(
    '/grupos',
    grupoCuentasClarasController.create
)

// GET /api/cuentas-claras/grupos
cuentasClarasRouter.get(
    '/grupos',
    grupoCuentasClarasController.getAll
)

// GET /api/cuentas-claras/grupos/:grupo_id
cuentasClarasRouter.get(
    '/grupos/:grupo_id',
    grupoCuentasClarasController.getById
)

// PUT /api/cuentas-claras/grupos/:grupo_id (solo creador)
cuentasClarasRouter.put(
    '/grupos/:grupo_id',
    grupoCuentasClarasController.update
)

// DELETE /api/cuentas-claras/grupos/:grupo_id (solo creador)
cuentasClarasRouter.delete(
    '/grupos/:grupo_id',
    grupoCuentasClarasController.remove
)

/* ---------- Personas del grupo ---------- */

// GET /api/cuentas-claras/grupos/:grupo_id/personas
cuentasClarasRouter.get(
    '/grupos/:grupo_id/personas',
    grupoCuentasClarasController.getPersonas
)

// POST /api/cuentas-claras/grupos/:grupo_id/personas (solo creador)
cuentasClarasRouter.post(
    '/grupos/:grupo_id/personas',
    grupoCuentasClarasController.addPersona
)

// PUT /api/cuentas-claras/grupos/:grupo_id/personas/:persona_id (solo creador)
cuentasClarasRouter.put(
    '/grupos/:grupo_id/personas/:persona_id',
    grupoCuentasClarasController.updatePersona
)

// DELETE /api/cuentas-claras/grupos/:grupo_id/personas/:persona_id (solo creador)
cuentasClarasRouter.delete(
    '/grupos/:grupo_id/personas/:persona_id',
    grupoCuentasClarasController.removePersona
)

/* ---------- Gastos ---------- */

// POST /api/cuentas-claras/grupos/:grupo_id/gastos
cuentasClarasRouter.post(
    '/grupos/:grupo_id/gastos',
    gastoCuentasClarasController.create
)

// GET /api/cuentas-claras/grupos/:grupo_id/gastos?categoria=&pagador_id=&persona_id=&desde=&hasta=
cuentasClarasRouter.get(
    '/grupos/:grupo_id/gastos',
    gastoCuentasClarasController.getAll
)

// GET /api/cuentas-claras/grupos/:grupo_id/gastos/:gasto_id
cuentasClarasRouter.get(
    '/grupos/:grupo_id/gastos/:gasto_id',
    gastoCuentasClarasController.getById
)

// PUT /api/cuentas-claras/grupos/:grupo_id/gastos/:gasto_id
cuentasClarasRouter.put(
    '/grupos/:grupo_id/gastos/:gasto_id',
    gastoCuentasClarasController.update
)

// DELETE /api/cuentas-claras/grupos/:grupo_id/gastos/:gasto_id
cuentasClarasRouter.delete(
    '/grupos/:grupo_id/gastos/:gasto_id',
    gastoCuentasClarasController.remove
)

/* ---------- Balances y estadisticas ---------- */

// GET /api/cuentas-claras/grupos/:grupo_id/balances
cuentasClarasRouter.get(
    '/grupos/:grupo_id/balances',
    gastoCuentasClarasController.getBalances
)

// GET /api/cuentas-claras/grupos/:grupo_id/estadisticas?desde=&hasta=
cuentasClarasRouter.get(
    '/grupos/:grupo_id/estadisticas',
    gastoCuentasClarasController.getEstadisticas
)

export default cuentasClarasRouter
