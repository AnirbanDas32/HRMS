import express from 'express';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { getOrganizationController, updateOrganizationController } from '../controllers/organizationController.js';
import { validateBody } from '../middleware/validateBody.js';
import { z } from 'zod';

const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  legalName: z.string().trim().max(160).optional(),
  contactEmail: z.string().email().max(254).optional(),
}).strict();

const router = express.Router();
router.use(authenticate);
router.get('/', requirePermission('organization:settings:manage'), getOrganizationController);
router.patch('/', requirePermission('organization:settings:manage'), validateBody(updateOrganizationSchema), updateOrganizationController);

export default router;
