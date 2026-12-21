import express from 'express';
import statusController from '../controllers/status.controller.js';

const statusRouter = express.Router()

statusRouter.get(
    '/ping', // GET /api/status/ping 
    statusController.ping
)

statusRouter.get(
    '/', // GET /api/status
    statusController.getStatus
)


export default statusRouter
