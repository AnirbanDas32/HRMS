import mongoose from 'mongoose';

const { Schema } = mongoose;

const holidaySchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  date: {
    type: Date,
    required: true,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000,
  },
  type: {
    type: String,
    enum: ['public', 'organization', 'regional', 'optional'],
    required: true,
  },
  scope: {
    type: String,
    enum: ['organization', 'branch', 'department'],
    default: 'organization',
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
  status: {
    type: String,
    enum: ['active', 'cancelled'],
    default: 'active',
    required: true,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

holidaySchema.pre('validate', function validateHolidayScope() {
  if (this.scope === 'branch' && !this.branchId) {
    this.invalidate('branchId', 'Branch holidays require a branch');
  }
  if (this.scope === 'department' && !this.departmentId) {
    this.invalidate('departmentId', 'Department holidays require a department');
  }
  if (this.scope === 'organization' && (this.branchId || this.departmentId)) {
    this.invalidate('scope', 'Organization holidays cannot include a narrower scope reference');
  }
  if (this.scope === 'branch' && this.departmentId) {
    this.invalidate('departmentId', 'Branch holidays cannot include a department');
  }
  if (this.scope === 'department' && this.branchId) {
    this.invalidate('branchId', 'Department holidays cannot include a branch');
  }
});

holidaySchema.index(
  { organizationId: 1, date: 1, scope: 1, branchId: 1, departmentId: 1 },
  { unique: true, name: 'holiday_scope_date_unique' },
);
holidaySchema.index(
  { organizationId: 1, status: 1, date: 1 },
  { name: 'holiday_organization_calendar' },
);

const Holiday = mongoose.models.Holiday || mongoose.model('Holiday', holidaySchema);

export default Holiday;
