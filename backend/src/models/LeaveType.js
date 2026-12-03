import mongoose from 'mongoose';

const { Schema } = mongoose;

const leaveTypeSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  code: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    match: /^[A-Z0-9][A-Z0-9_-]*$/,
    maxlength: 30,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 100,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
  },
  classification: {
    type: String,
    enum: ['paid', 'unpaid'],
    required: true,
  },
  isSystem: {
    type: Boolean,
    default: false,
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

leaveTypeSchema.index(
  { organizationId: 1, code: 1 },
  { unique: true, name: 'leave_type_organization_code_unique' },
);
leaveTypeSchema.index(
  { organizationId: 1, status: 1, name: 1 },
  { name: 'leave_type_organization_directory' },
);

const LeaveType = mongoose.models.LeaveType
  || mongoose.model('LeaveType', leaveTypeSchema);

export default LeaveType;
