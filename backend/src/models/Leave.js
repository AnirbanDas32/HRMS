import mongoose from 'mongoose';

const { Schema } = mongoose;

const emergencyContactSchema = new Schema({
  name: {
    type: String,
    trim: true,
    maxlength: 120,
  },
  relationship: {
    type: String,
    trim: true,
    maxlength: 80,
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 40,
  },
}, { _id: false });

const leaveSchema = new Schema({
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
  submittedByUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  leaveTypeId: {
    type: Schema.Types.ObjectId,
    ref: 'LeaveType',
    required: true,
    immutable: true,
  },
  leavePolicyId: {
    type: Schema.Types.ObjectId,
    ref: 'LeavePolicy',
    required: true,
    immutable: true,
  },
  balanceId: {
    type: Schema.Types.ObjectId,
    ref: 'LeaveBalance',
    immutable: true,
  },
  submissionKey: {
    type: String,
    trim: true,
    maxlength: 120,
  },
  startDate: {
    type: Date,
    required: true,
  },
  endDate: {
    type: Date,
    required: true,
    validate: {
      validator(value) {
        return !this.startDate || value >= this.startDate;
      },
      message: 'endDate must be on or after startDate',
    },
  },
  isHalfDay: {
    type: Boolean,
    default: false,
    required: true,
  },
  halfDayDate: {
    type: Date,
    required() {
      return this.isHalfDay;
    },
    validate: {
      validator(value) {
        return this.isHalfDay ? value instanceof Date : value === undefined;
      },
      message: 'halfDayDate is required only for a half-day application',
    },
  },
  halfDaySession: {
    type: String,
    enum: ['first_half', 'second_half'],
    required() {
      return this.isHalfDay;
    },
    validate: {
      validator(value) {
        return this.isHalfDay ? Boolean(value) : value === undefined;
      },
      message: 'halfDaySession is required only for a half-day application',
    },
  },
  reason: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 2000,
  },
  emergencyContact: {
    type: emergencyContactSchema,
  },
  totalCalendarDays: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger,
  },
  excludedWeekendDays: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger,
  },
  excludedHolidayDays: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isInteger,
  },
  requestedHalfDayUnits: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled', 'withdrawn'],
    default: 'pending',
    required: true,
  },
  submittedAt: {
    type: Date,
    default: Date.now,
    required: true,
    immutable: true,
  },
  submittedTimezone: {
    type: String,
    enum: ['Asia/Kolkata'],
    default: 'Asia/Kolkata',
    required: true,
    immutable: true,
  },
  closedAt: {
    type: Date,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

leaveSchema.pre('validate', function validateHalfDayRange() {
  if (this.isHalfDay && ![1, 3].includes(this.requestedHalfDayUnits)) {
    this.invalidate('requestedHalfDayUnits', 'A half-day application must request 0.5 or 1.5 days');
  }
  if (this.isHalfDay && this.startDate && this.endDate && this.halfDayDate
    && (this.halfDayDate < this.startDate || this.halfDayDate > this.endDate)) {
    this.invalidate('halfDayDate', 'The half-day date must be within the request dates');
  }
});

leaveSchema.index(
  { organizationId: 1, employeeId: 1, createdAt: -1 },
  { name: 'leave_employee_history' },
);
leaveSchema.index(
  { organizationId: 1, status: 1, startDate: 1, endDate: 1 },
  { name: 'leave_approval_calendar' },
);
leaveSchema.index(
  { organizationId: 1, employeeId: 1, submissionKey: 1 },
  {
    unique: true,
    partialFilterExpression: { submissionKey: { $type: 'string' } },
    name: 'leave_employee_submission_key_unique',
  },
);

const Leave = mongoose.models.Leave || mongoose.model('Leave', leaveSchema);

export default Leave;
