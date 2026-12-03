import mongoose from 'mongoose';

const { Schema } = mongoose;

function halfDayUnitField() {
  return {
    type: Number,
    default: 0,
    min: 0,
    validate: Number.isInteger,
  };
}

const leaveBalanceSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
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
  financialYearStart: {
    type: Date,
    required: true,
    immutable: true,
  },
  financialYearEnd: {
    type: Date,
    required: true,
    validate: {
      validator(value) {
        return !this.financialYearStart || value > this.financialYearStart;
      },
      message: 'financialYearEnd must be after financialYearStart',
    },
  },
  openingHalfDayUnits: halfDayUnitField(),
  carriedForwardHalfDayUnits: halfDayUnitField(),
  carriedForwardExpiresAt: {
    type: Date,
  },
  accruedHalfDayUnits: halfDayUnitField(),
  pendingHalfDayUnits: halfDayUnitField(),
  usedHalfDayUnits: halfDayUnitField(),
  adjustmentHalfDayUnits: {
    type: Number,
    default: 0,
    validate: Number.isInteger,
  },
  expiredHalfDayUnits: halfDayUnitField(),
  isClosed: {
    type: Boolean,
    default: false,
    required: true,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

leaveBalanceSchema.virtual('availableHalfDayUnits').get(function availableHalfDayUnits() {
  return this.openingHalfDayUnits
    + this.carriedForwardHalfDayUnits
    + this.accruedHalfDayUnits
    + this.adjustmentHalfDayUnits
    - this.pendingHalfDayUnits
    - this.usedHalfDayUnits
    - this.expiredHalfDayUnits;
});

leaveBalanceSchema.index(
  { organizationId: 1, employeeId: 1, leaveTypeId: 1, financialYearStart: 1 },
  { unique: true, name: 'leave_balance_employee_type_year_unique' },
);
leaveBalanceSchema.index(
  { organizationId: 1, employeeId: 1, financialYearStart: 1 },
  { name: 'leave_balance_employee_year' },
);

const LeaveBalance = mongoose.models.LeaveBalance
  || mongoose.model('LeaveBalance', leaveBalanceSchema);

export default LeaveBalance;
