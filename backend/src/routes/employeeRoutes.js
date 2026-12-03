import express from 'express';
import {
  getEmployeeController,
  listEmployeesController,
} from '../controllers/employeeController.js';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { validateQuery } from '../middleware/validateQuery.js';
import { employeeListQuerySchema } from '../validators/employeeValidators.js';

const router = express.Router();

router.get(
  '/',
  authenticate,
  requirePermission('employees:read'),
  validateQuery(employeeListQuerySchema),
  listEmployeesController,
);
router.get(
  '/:employeeId',
  authenticate,
  requirePermission('employees:read'),
  getEmployeeController,
);

export default router;
