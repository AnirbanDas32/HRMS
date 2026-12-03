import mongoose from 'mongoose';

const { Schema } = mongoose;

const employeeGroupSchema = new Schema({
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
    maxlength: 40,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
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

employeeGroupSchema.index(
  { organizationId: 1, code: 1 },
  { unique: true, name: 'employee_group_organization_code_unique' },
);
employeeGroupSchema.index(
  { organizationId: 1, name: 1 },
  { unique: true, name: 'employee_group_organization_name_unique' },
);

const EmployeeGroup = mongoose.models.EmployeeGroup
  || mongoose.model('EmployeeGroup', employeeGroupSchema);

export default EmployeeGroup;
