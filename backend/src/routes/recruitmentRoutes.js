import express from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import { Candidate } from '../models/index.js';

const candidateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().email().max(254),
  position: z.string().trim().min(2).max(160),
  department: z.string().trim().min(2).max(160),
  stage: z.enum(['applied', 'screening', 'interview', 'offer', 'hired', 'rejected']).default('applied'),
  source: z.string().trim().max(100).optional(),
}).strict();

const router = express.Router();
router.use(authenticate);
router.get('/', requirePermission('recruitment:read'), async (request, response) => {
  const candidates = await Candidate.find({ organizationId: request.auth.organizationId })
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  response.status(200).json({ success: true, data: { candidates } });
});
router.post('/', requirePermission('recruitment:manage'), validateBody(candidateSchema), async (request, response) => {
  const candidate = await Candidate.create({
    organizationId: request.auth.organizationId,
    ...request.validatedBody,
  });
  response.status(201).json({ success: true, data: { candidate } });
});

export default router;
