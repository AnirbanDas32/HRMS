import mongoose from 'mongoose';

const { Schema } = mongoose;

const leaveApprovalSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  leaveId: {
    type: Schema.Types.ObjectId,
    ref: 'Leave',
    required: true,
    immutable: true,
  },
  sequence: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger,
    immutable: true,
  },
  required: {
    type: Boolean,
    default: true,
    required: true,
    immutable: true,
  },
  approverType: {
    type: String,
    enum: ['manager', 'role', 'user'],
    required: true,
    immutable: true,
  },
  roleKey: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 80,
    immutable: true,
  },
  approverUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    immutable: true,
  },
  approverEmployeeId: {
    type: Schema.Types.ObjectId,
    ref: 'Employee',
    immutable: true,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'information_requested', 'skipped'],
    default: 'pending',
    required: true,
  },
  decisionReason: {
    type: String,
    trim: true,
    maxlength: 2000,
  },
  decidedByUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
  },
  decidedAt: {
    type: Date,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

leaveApprovalSchema.pre('validate', function validateDecision() {
  if (this.approverType === 'role' && !this.roleKey) {
    this.invalidate('roleKey', 'Role approval requires a role key');
  }
  if (this.approverType === 'user' && !this.approverUserId) {
    this.invalidate('approverUserId', 'User approval requires an approver user');
  }
  if (this.status === 'rejected' && !this.decisionReason?.trim()) {
    this.invalidate('decisionReason', 'A rejection reason is required');
  }
  if (['approved', 'rejected', 'information_requested'].includes(this.status)) {
    if (!this.decidedByUserId) {
      this.invalidate('decidedByUserId', 'A decision requires an authenticated user');
    }
    if (!this.decidedAt) {
      this.invalidate('decidedAt', 'A decision timestamp is required');
    }
  }
});

leaveApprovalSchema.index(
  { organizationId: 1, leaveId: 1, sequence: 1 },
  { unique: true, name: 'leave_approval_step_unique' },
);
leaveApprovalSchema.index(
  { organizationId: 1, approverUserId: 1, status: 1, createdAt: -1 },
  { name: 'leave_approval_user_queue' },
);
leaveApprovalSchema.index(
  { organizationId: 1, approverEmployeeId: 1, status: 1, createdAt: -1 },
  { name: 'leave_approval_employee_queue' },
);

const LeaveApproval = mongoose.models.LeaveApproval
  || mongoose.model('LeaveApproval', leaveApprovalSchema);

export default LeaveApproval;
