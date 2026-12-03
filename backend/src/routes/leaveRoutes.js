import express from 'express';
import {
  adjustLeaveBalanceController,
  cancelLeaveRequestController,
  createHolidayController,
  createLeavePolicyController,
  createLeaveRequestController,
  createLeaveTypeController,
  decideLeaveApprovalController,
  listApprovalQueueController,
  listHolidaysController,
  listLeaveBalancesController,
  listLeavePoliciesController,
  listLeaveRequestsController,
  listLeaveTypesController,
  setHolidayStatusController,
  setLeavePolicyStatusController,
  setLeaveTypeStatusController,
} from '../controllers/leaveController.js';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import { validateQuery } from '../middleware/validateQuery.js';
import {
  balanceAdjustmentSchema,
  holidayQuerySchema,
  holidaySchema,
  holidayStatusSchema,
  leaveBalanceQuerySchema,
  leaveDecisionSchema,
  leavePolicySchema,
  leavePolicyStatusSchema,
  leaveRequestQuerySchema,
  leaveRequestSchema,
  leaveTypeSchema,
  leaveTypeStatusSchema,
} from '../validators/leaveValidators.js';

const router = express.Router();
router.use(authenticate);

router.get('/types', requirePermission('leave:read'), listLeaveTypesController);
router.post(
  '/types',
  requirePermission('leave:types:manage'),
  validateBody(leaveTypeSchema),
  createLeaveTypeController,
);
router.patch(
  '/types/:leaveTypeId/status',
  requirePermission('leave:types:manage'),
  validateBody(leaveTypeStatusSchema),
  setLeaveTypeStatusController,
);

router.get('/policies', requirePermission('leave:policies:manage'), listLeavePoliciesController);
router.post(
  '/policies',
  requirePermission('leave:policies:manage'),
  validateBody(leavePolicySchema),
  createLeavePolicyController,
);
router.patch(
  '/policies/:policyId/status',
  requirePermission('leave:policies:manage'),
  validateBody(leavePolicyStatusSchema),
  setLeavePolicyStatusController,
);

router.get('/holidays', requirePermission('leave:read'), validateQuery(holidayQuerySchema), listHolidaysController);
router.post(
  '/holidays',
  requirePermission('leave:holidays:manage'),
  validateBody(holidaySchema),
  createHolidayController,
);
router.patch(
  '/holidays/:holidayId/status',
  requirePermission('leave:holidays:manage'),
  validateBody(holidayStatusSchema),
  setHolidayStatusController,
);

router.get(
  '/balances',
  requirePermission('leave:read'),
  validateQuery(leaveBalanceQuerySchema),
  listLeaveBalancesController,
);
router.post(
  '/balances/adjustments',
  requirePermission('leave:balances:manage'),
  validateBody(balanceAdjustmentSchema),
  adjustLeaveBalanceController,
);

router.get('/requests', requirePermission('leave:read'), validateQuery(leaveRequestQuerySchema), listLeaveRequestsController);
router.post('/requests', requirePermission('leave:create'), validateBody(leaveRequestSchema), createLeaveRequestController);
router.post('/requests/:leaveId/cancel', requirePermission('leave:cancel'), cancelLeaveRequestController);

router.get('/approvals', requirePermission('leave:approvals:read'), listApprovalQueueController);
router.post(
  '/approvals/:approvalId/decision',
  requirePermission('leave:approvals:decide'),
  validateBody(leaveDecisionSchema),
  decideLeaveApprovalController,
);

export default router;
