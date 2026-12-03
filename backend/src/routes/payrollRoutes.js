import express from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import { PayrollRun } from '../models/index.js';

const payrollSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  payDate: z.string().datetime(),
  status: z.enum(['draft', 'processing', 'approved', 'paid']).default('draft'),
  employeeCount: z.number().int().min(0).default(0),
  grossAmount: z.number().min(0).default(0),
}).strict();

const router = express.Router();
router.use(authenticate);
router.get('/', requirePermission('payroll:read'), async (request, response) => {
  const runs = await PayrollRun.find({ organizationId: request.auth.organizationId })
    .sort({ period: -1 })
    .lean();
  response.status(200).json({ success: true, data: { runs } });
});
router.post('/', requirePermission('payroll:manage'), validateBody(payrollSchema), async (request, response) => {
  const run = await PayrollRun.create({
    organizationId: request.auth.organizationId,
    createdByUserId: request.auth.userId,
    ...request.validatedBody,
  });
  response.status(201).json({ success: true, data: { run } });
});

export default router;
