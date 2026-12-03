import mongoose from 'mongoose';

const { Schema } = mongoose;

const approvalStepSchema = new Schema({
  sequence: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger,
  },
  approverType: {
    type: String,
    enum: ['manager', 'role', 'user'],
    required: true,
  },
  roleKey: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 80,
  },
  approverUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  required: {
    type: Boolean,
    default: true,
  },
}, { _id: false });

const leavePolicySchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  leaveTypeId: {
    type: Schema.Types.ObjectId,
    ref: 'LeaveType',
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  scope: {
    type: String,
    enum: ['organization', 'branch', 'department', 'employee_group'],
    required: true,
  },
  branchId: {
    type: Schema.Types.ObjectId,
    ref: 'Branch',
  },
  departmentId: {
    type: Schema.Types.ObjectId,
    ref: 'Department',
  },
  employeeGroupId: {
    type: Schema.Types.ObjectId,
    ref: 'EmployeeGroup',
  },
  effectiveFrom: {
    type: Date,
    required: true,
  },
  effectiveTo: {
    type: Date,
    validate: {
      validator(value) {
        return !value || !this.effectiveFrom || value >= this.effectiveFrom;
      },
      message: 'effectiveTo must be on or after effectiveFrom',
    },
  },
  financialYearStartMonth: {
    type: Number,
    required: true,
    min: 1,
    max: 12,
    validate: Number.isInteger,
  },
  annualAllocationHalfDayUnits: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger,
  },
  accrualFrequency: {
    type: String,
    enum: ['none', 'monthly', 'annual'],
    required: true,
  },
  maximumConsecutiveHalfDayUnits: {
    type: Number,
    min: 1,
    validate: Number.isInteger,
  },
  minimumNoticeCalendarDays: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger,
  },
  minimumServiceDays: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger,
  },
  allowPastDateApplications: {
    type: Boolean,
    required: true,
  },
  allowHalfDays: {
    type: Boolean,
    required: true,
  },
  allowNegativeBalance: {
    type: Boolean,
    required: true,
  },
  carryForwardAllowed: {
    type: Boolean,
    required: true,
  },
  carryForwardLimitHalfDayUnits: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger,
  },
  carryForwardExpiresAfterMonths: {
    type: Number,
    min: 1,
    max: 120,
    validate: Number.isInteger,
  },
  encashmentEligible: {
    type: Boolean,
    required: true,
  },
  approvalSteps: {
    type: [approvalStepSchema],
    required: true,
    validate: {
      validator(steps) {
        const sequences = steps.map((step) => step.sequence);
        return steps.length > 0 && new Set(sequences).size === sequences.length;
      },
      message: 'At least one approval step with a unique sequence is required',
    },
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
    required: true,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

leavePolicySchema.pre('validate', function validatePolicyScope() {
  const scopeReferences = {
    branch: this.branchId,
    department: this.departmentId,
    employee_group: this.employeeGroupId,
  };
  const requiredReference = scopeReferences[this.scope];

  if (this.scope !== 'organization' && !requiredReference) {
    this.invalidate(`${this.scope === 'employee_group' ? 'employeeGroupId' : `${this.scope}Id`}`, `${this.scope} scope requires a matching reference`);
  }
  if (this.scope === 'organization' && (this.branchId || this.departmentId || this.employeeGroupId)) {
    this.invalidate('scope', 'Organization scope cannot include a narrower scope reference');
  }
  for (const [scope, reference] of Object.entries(scopeReferences)) {
    if (scope !== this.scope && reference) {
      this.invalidate('scope', `A ${scope} reference is not valid for ${this.scope} scope`);
    }
  }

  for (const step of this.approvalSteps) {
    if (step.approverType === 'role' && !step.roleKey) {
      this.invalidate('approvalSteps', 'Role approval steps require a role key');
    }
    if (step.approverType === 'user' && !step.approverUserId) {
      this.invalidate('approvalSteps', 'User approval steps require an approver user');
    }
    if (step.approverType !== 'role' && step.roleKey) {
      this.invalidate('approvalSteps', 'Only role approval steps may include a role key');
    }
    if (step.approverType !== 'user' && step.approverUserId) {
      this.invalidate('approvalSteps', 'Only user approval steps may include an approver user');
    }
  }
});

leavePolicySchema.index(
  {
    organizationId: 1,
    leaveTypeId: 1,
    scope: 1,
    branchId: 1,
    departmentId: 1,
    employeeGroupId: 1,
    effectiveFrom: 1,
  },
  { unique: true, name: 'leave_policy_scope_effective_unique' },
);
leavePolicySchema.index(
  { organizationId: 1, status: 1, scope: 1, leaveTypeId: 1, effectiveFrom: -1 },
  { name: 'leave_policy_lookup' },
);

const LeavePolicy = mongoose.models.LeavePolicy
  || mongoose.model('LeavePolicy', leavePolicySchema);

export default LeavePolicy;
