import mongoose from 'mongoose';

const { Schema } = mongoose;

const leaveBalanceTransactionSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  balanceId: {
    type: Schema.Types.ObjectId,
    ref: 'LeaveBalance',
    required: true,
    immutable: true,
  },
  employeeId: {
    type: Schema.Types.ObjectId,
    ref: 'Employee',
    required: true,
    immutable: true,
  },
  leaveTypeId: {
    type: Schema.Types.ObjectId,
    ref: 'LeaveType',
    required: true,
    immutable: true,
  },
  transactionType: {
    type: String,
    enum: [
      'opening',
      'accrual',
      'carry_forward',
      'pending_reservation',
      'pending_release',
      'approval_deduction',
      'cancellation_restoration',
      'manual_adjustment',
      'expiry',
      'encashment',
      'correction',
    ],
    required: true,
    immutable: true,
  },
  balanceBucket: {
    type: String,
    enum: ['opening', 'carried_forward', 'accrued', 'pending', 'used', 'adjustment', 'expired'],
    required: true,
    immutable: true,
  },
  amountHalfDayUnits: {
    type: Number,
    required: true,
    validate: {
      validator(value) {
        return Number.isInteger(value) && value !== 0;
      },
      message: 'amountHalfDayUnits must be a non-zero integer',
    },
    immutable: true,
  },
  referenceType: {
    type: String,
    enum: ['leave', 'policy', 'manual_adjustment', 'financial_year'],
    required: true,
    immutable: true,
  },
  referenceId: {
    type: Schema.Types.ObjectId,
    immutable: true,
  },
  idempotencyKey: {
    type: String,
    required: true,
    trim: true,
    maxlength: 180,
    immutable: true,
  },
  createdByUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    immutable: true,
  },
  note: {
    type: String,
    trim: true,
    maxlength: 1000,
    immutable: true,
  },
}, {
  timestamps: { createdAt: true, updatedAt: false },
  strict: 'throw',
});

leaveBalanceTransactionSchema.index(
  { organizationId: 1, idempotencyKey: 1 },
  { unique: true, name: 'leave_balance_transaction_idempotency_unique' },
);
leaveBalanceTransactionSchema.index(
  { organizationId: 1, balanceId: 1, createdAt: -1 },
  { name: 'leave_balance_transaction_history' },
);

const LeaveBalanceTransaction = mongoose.models.LeaveBalanceTransaction
  || mongoose.model('LeaveBalanceTransaction', leaveBalanceTransactionSchema);

export default LeaveBalanceTransaction;
