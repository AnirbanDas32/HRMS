import express from 'express';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { listUsersController } from '../controllers/userController.js';

const router = express.Router();
router.get('/', authenticate, requirePermission('users:read'), listUsersController);

export default router;
