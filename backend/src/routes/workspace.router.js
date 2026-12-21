import express from 'express';
import authMiddleware from '../middlewares/auth.middleware.js';
import workspaceController from '../controllers/workspace.controller.js';

const workspaceRouter = new express.Router()

workspaceRouter.use(authMiddleware)

workspaceRouter.post(
    '/', //POST /api/workspace
    workspaceController.create
)

export default workspaceRouter
