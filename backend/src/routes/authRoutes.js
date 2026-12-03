import express from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  acceptInvitationController,
  createInvitationController,
  loginController,
  logoutController,
  meController,
  refreshController,
} from '../controllers/authController.js';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import {
  acceptInvitationSchema,
  createInvitationSchema,
  loginSchema,
} from '../validators/authValidators.js';

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const invitationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

router.post('/login', loginLimiter, validateBody(loginSchema), loginController);
router.post(
  '/invitations/accept',
  invitationLimiter,
  validateBody(acceptInvitationSchema),
  acceptInvitationController,
);
router.post(
  '/invitations',
  invitationLimiter,
  authenticate,
  requirePermission('users:invite'),
  validateBody(createInvitationSchema),
  createInvitationController,
);
router.post('/refresh', refreshLimiter, refreshController);
router.post('/logout', logoutController);
router.get('/me', authenticate, meController);

export default router;
