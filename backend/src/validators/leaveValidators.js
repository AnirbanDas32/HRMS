import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const dateOnly = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime())
      && parsed.toISOString().slice(0, 10) === value;
  });

const leaveTypeId = objectId;

const approvalStepSchema = z.object({
  sequence: z.number().int().min(1).max(10),
  approverType: z.enum(['manager', 'role', 'user']),
  roleKey: z.string().trim().toLowerCase().min(1).max(80).optional(),
  approverUserId: objectId.optional(),
  required: z.boolean().default(true),
}).strict().superRefine((step, context) => {
  if (step.approverType === 'role' && !step.roleKey) {
    context.addIssue({ code: 'custom', path: ['roleKey'], message: 'A role key is required' });
  }
  if (step.approverType !== 'role' && step.roleKey) {
    context.addIssue({ code: 'custom', path: ['roleKey'], message: 'This step cannot include a role key' });
  }
  if (step.approverType === 'user' && !step.approverUserId) {
    context.addIssue({ code: 'custom', path: ['approverUserId'], message: 'An approver user is required' });
  }
  if (step.approverType !== 'user' && step.approverUserId) {
    context.addIssue({ code: 'custom', path: ['approverUserId'], message: 'This step cannot include a user' });
  }
});

export const leaveTypeSchema = z.object({
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  classification: z.enum(['paid', 'unpaid']),
}).strict();

export const leaveTypeStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
}).strict();

export const leavePolicySchema = z.object({
  leaveTypeId,
  name: z.string().trim().min(2).max(120),
  scope: z.enum(['organization', 'branch', 'department', 'employee_group']),
  branchId: objectId.optional(),
  departmentId: objectId.optional(),
  employeeGroupId: objectId.optional(),
  effectiveFrom: dateOnly,
  effectiveTo: dateOnly.optional(),
  financialYearStartMonth: z.number().int().min(1).max(12),
  annualAllocationHalfDayUnits: z.number().int().min(0).max(2000),
  accrualFrequency: z.enum(['none', 'monthly', 'annual']),
  maximumConsecutiveHalfDayUnits: z.number().int().min(1).max(2000).optional(),
  minimumNoticeCalendarDays: z.number().int().min(0).max(365),
  minimumServiceDays: z.number().int().min(0).max(36500),
  allowPastDateApplications: z.boolean(),
  allowHalfDays: z.boolean(),
  allowNegativeBalance: z.boolean(),
  carryForwardAllowed: z.boolean(),
  carryForwardLimitHalfDayUnits: z.number().int().min(0).max(2000),
  carryForwardExpiresAfterMonths: z.number().int().min(1).max(120).optional(),
  encashmentEligible: z.boolean(),
  approvalSteps: z.array(approvalStepSchema).min(1).max(10),
}).strict().superRefine((policy, context) => {
  const scopedIds = {
    branch: policy.branchId,
    department: policy.departmentId,
    employee_group: policy.employeeGroupId,
  };
  for (const [scope, id] of Object.entries(scopedIds)) {
    if (policy.scope === scope && !id) {
      context.addIssue({ code: 'custom', path: [`${scope === 'employee_group' ? 'employeeGroupId' : `${scope}Id`}`], message: 'The policy scope reference is required' });
    } else if (policy.scope !== scope && id) {
      context.addIssue({ code: 'custom', path: [`${scope === 'employee_group' ? 'employeeGroupId' : `${scope}Id`}`], message: 'The reference does not match the policy scope' });
    }
  }
  if (policy.effectiveTo && policy.effectiveTo < policy.effectiveFrom) {
    context.addIssue({ code: 'custom', path: ['effectiveTo'], message: 'The end date must not precede the start date' });
  }
  const sequences = policy.approvalSteps.map((step) => step.sequence);
  if (new Set(sequences).size !== sequences.length) {
    context.addIssue({ code: 'custom', path: ['approvalSteps'], message: 'Approval step numbers must be unique' });
  }
  if (!policy.carryForwardAllowed && policy.carryForwardLimitHalfDayUnits > 0) {
    context.addIssue({ code: 'custom', path: ['carryForwardLimitHalfDayUnits'], message: 'A carry-forward limit requires carry-forward to be enabled' });
  }
});

export const leavePolicyStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
}).strict();

export const leaveRequestSchema = z.object({
  leaveTypeId,
  startDate: dateOnly,
  endDate: dateOnly,
  isHalfDay: z.boolean().default(false),
  halfDayDate: dateOnly.optional(),
  halfDaySession: z.enum(['first_half', 'second_half']).optional(),
  reason: z.string().trim().min(1).max(2000),
  submissionKey: z.string().trim().min(8).max(120).optional(),
}).strict().superRefine((request, context) => {
  if (request.endDate < request.startDate) {
    context.addIssue({ code: 'custom', path: ['endDate'], message: 'End date must be on or after start date' });
  }
  if (request.isHalfDay && !request.halfDayDate) {
    context.addIssue({ code: 'custom', path: ['halfDayDate'], message: 'Select the date for the half-day portion' });
  }
  if (request.isHalfDay && request.halfDayDate
    && (request.halfDayDate < request.startDate || request.halfDayDate > request.endDate)) {
    context.addIssue({ code: 'custom', path: ['halfDayDate'], message: 'The half-day date must be within the request dates' });
  }
  if (request.isHalfDay && !request.halfDaySession) {
    context.addIssue({ code: 'custom', path: ['halfDaySession'], message: 'Select which half of the day' });
  }
  if (!request.isHalfDay && (request.halfDayDate || request.halfDaySession)) {
    context.addIssue({ code: 'custom', path: ['halfDayDate'], message: 'Half-day details are only valid for a half-day request' });
  }
});

export const leaveDecisionSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reason: z.string().trim().max(2000).optional(),
}).strict().superRefine((decision, context) => {
  if (decision.decision === 'rejected' && !decision.reason) {
    context.addIssue({ code: 'custom', path: ['reason'], message: 'A rejection reason is required' });
  }
});

export const leaveRequestQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'cancelled', 'withdrawn']).optional(),
  employeeId: objectId.optional(),
}).strict();

export const leaveBalanceQuerySchema = z.object({
  employeeId: objectId.optional(),
}).strict();

export const holidayQuerySchema = z.object({
  from: dateOnly.optional(),
  to: dateOnly.optional(),
}).strict().superRefine((query, context) => {
  if (query.from && query.to && query.to < query.from) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'End date must not precede start date' });
  }
});

export const holidaySchema = z.object({
  name: z.string().trim().min(2).max(120),
  date: dateOnly,
  description: z.string().trim().max(1000).optional(),
  type: z.enum(['public', 'organization', 'regional', 'optional']),
  scope: z.enum(['organization', 'branch', 'department']).default('organization'),
  branchId: objectId.optional(),
  departmentId: objectId.optional(),
}).strict().superRefine((holiday, context) => {
  if (holiday.scope === 'branch' && !holiday.branchId) {
    context.addIssue({ code: 'custom', path: ['branchId'], message: 'A branch is required' });
  }
  if (holiday.scope !== 'branch' && holiday.branchId) {
    context.addIssue({ code: 'custom', path: ['branchId'], message: 'Branch must match the selected scope' });
  }
  if (holiday.scope === 'department' && !holiday.departmentId) {
    context.addIssue({ code: 'custom', path: ['departmentId'], message: 'A department is required' });
  }
  if (holiday.scope !== 'department' && holiday.departmentId) {
    context.addIssue({ code: 'custom', path: ['departmentId'], message: 'Department must match the selected scope' });
  }
});

export const holidayStatusSchema = z.object({
  status: z.enum(['active', 'cancelled']),
}).strict();

export const balanceAdjustmentSchema = z.object({
  employeeId: objectId,
  leaveTypeId,
  amountHalfDayUnits: z.number().int().min(-2000).max(2000).refine((value) => value !== 0),
  idempotencyKey: z.string().trim().min(8).max(180),
  note: z.string().trim().min(1).max(1000),
}).strict();
