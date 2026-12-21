import express from "express";
import authMiddleware from "../middlewares/auth.middleware.js";
import authEspacioMiddleware from "../middlewares/authEspacio.middleware.js";
import espacioController from "../controllers/espacio.controller.js";
import listaEspacioController from "../controllers/listaEspacio.controller.js";
import gastoEspacioController from "../controllers/gastoEspacio.controller.js";
import recurrenteController from "../controllers/recurrente.controller.js";

const espacioRouter = express.Router();

/* Sugerencias por tipo de espacio (disponible para usuarios registrados e invitados) */
espacioRouter.get("/sugerencias", authEspacioMiddleware, espacioController.getSugerencias);

/* Reclamar perfil de invitado al iniciar sesion con cuenta registrada */
espacioRouter.post("/reclamar-invitado", authMiddleware, espacioController.reclamarInvitado);

/* Importar grupo legacy de Cuentas Claras como Espacio */
espacioRouter.post("/importar-grupo", authMiddleware, espacioController.importarGrupoLegacy);

/* CRUD de espacios */
espacioRouter.post("/", authEspacioMiddleware, espacioController.create);
espacioRouter.get("/", authEspacioMiddleware, espacioController.getAll);
espacioRouter.get("/:espacio_id", authEspacioMiddleware, espacioController.getById);
espacioRouter.put("/:espacio_id", authEspacioMiddleware, espacioController.update);
espacioRouter.delete("/:espacio_id", authEspacioMiddleware, espacioController.remove);

/* Participantes */
espacioRouter.get("/:espacio_id/participantes", authEspacioMiddleware, espacioController.getParticipantes);
espacioRouter.post("/:espacio_id/participantes", authEspacioMiddleware, espacioController.addParticipante);
espacioRouter.put("/:espacio_id/participantes/:participante_id", authEspacioMiddleware, espacioController.updateParticipante);
espacioRouter.delete("/:espacio_id/participantes/:participante_id", authEspacioMiddleware, espacioController.removeParticipante);

/* Invitaciones por link (revocables) */
espacioRouter.get("/:espacio_id/invitaciones", authEspacioMiddleware, espacioController.getInvitaciones);
espacioRouter.post("/:espacio_id/invitaciones", authEspacioMiddleware, espacioController.createInvitacion);
espacioRouter.delete("/:espacio_id/invitaciones/:invitacion_id", authEspacioMiddleware, espacioController.revocarInvitacion);

/* Listas del Espacio */
espacioRouter.get("/:espacio_id/listas", authEspacioMiddleware, listaEspacioController.getAll);
espacioRouter.post("/:espacio_id/listas", authEspacioMiddleware, listaEspacioController.create);
espacioRouter.post("/:espacio_id/listas/vincular", authEspacioMiddleware, listaEspacioController.vincularListaExistente);
espacioRouter.put("/:espacio_id/listas/:lista_id", authEspacioMiddleware, listaEspacioController.update);
espacioRouter.delete("/:espacio_id/listas/:lista_id", authEspacioMiddleware, listaEspacioController.remove);
espacioRouter.post("/:espacio_id/listas/:lista_id/items", authEspacioMiddleware, listaEspacioController.addItems);
espacioRouter.put("/:espacio_id/listas/:lista_id/items/:item_id", authEspacioMiddleware, listaEspacioController.updateItem);
espacioRouter.delete("/:espacio_id/listas/:lista_id/items/:item_id", authEspacioMiddleware, listaEspacioController.removeItem);
espacioRouter.patch("/:espacio_id/listas/:lista_id/items/:item_id/check", authEspacioMiddleware, listaEspacioController.checkItem);

/* Gastos, saldos (ARS / USD separados) y pagos del Espacio */
espacioRouter.get("/:espacio_id/gastos", authEspacioMiddleware, gastoEspacioController.getAll);
espacioRouter.post("/:espacio_id/gastos", authEspacioMiddleware, gastoEspacioController.create);
espacioRouter.put("/:espacio_id/gastos/:gasto_id", authEspacioMiddleware, gastoEspacioController.update);
espacioRouter.delete("/:espacio_id/gastos/:gasto_id", authEspacioMiddleware, gastoEspacioController.remove);
espacioRouter.get("/:espacio_id/saldos", authEspacioMiddleware, gastoEspacioController.getSaldos);
espacioRouter.get("/:espacio_id/pagos", authEspacioMiddleware, gastoEspacioController.getPagos);
espacioRouter.post("/:espacio_id/pagos", authEspacioMiddleware, gastoEspacioController.registrarPago);
espacioRouter.patch("/:espacio_id/pagos/:pago_id/anular", authEspacioMiddleware, gastoEspacioController.anularPago);

/* Gastos recurrentes y resumen mensual con arrastre (exclusivo Convivencia) */
espacioRouter.get("/:espacio_id/recurrentes", authEspacioMiddleware, recurrenteController.getAll);
espacioRouter.post("/:espacio_id/recurrentes", authEspacioMiddleware, recurrenteController.create);
espacioRouter.put("/:espacio_id/recurrentes/:recurrente_id", authEspacioMiddleware, recurrenteController.update);
espacioRouter.delete("/:espacio_id/recurrentes/:recurrente_id", authEspacioMiddleware, recurrenteController.remove);
espacioRouter.post("/:espacio_id/recurrentes/:recurrente_id/cargar", authEspacioMiddleware, recurrenteController.cargarEnPeriodo);
espacioRouter.get("/:espacio_id/resumen-mensual", authEspacioMiddleware, recurrenteController.getResumenMensual);

export default espacioRouter;
