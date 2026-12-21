import express from "express";
import espacioController from "../controllers/espacio.controller.js";

const invitacionRouter = express.Router();

/* Rutas publicas para aceptar un link de invitacion a un Espacio */
invitacionRouter.get("/:token", espacioController.getInvitacionPublica);
invitacionRouter.post("/:token/aceptar", espacioController.aceptarInvitacion);

export default invitacionRouter;
