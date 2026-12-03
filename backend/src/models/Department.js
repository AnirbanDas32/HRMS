import mongoose from 'mongoose';

const { Schema } = mongoose;

const departmentSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  branchId: {
    type: Schema.Types.ObjectId,
    ref: 'Branch',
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
    maxlength: 100,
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

departmentSchema.index(
  { organizationId: 1, branchId: 1, code: 1 },
  { unique: true, name: 'department_organization_branch_code_unique' },
);
departmentSchema.index(
  { organizationId: 1, branchId: 1, name: 1 },
  { unique: true, name: 'department_organization_branch_name_unique' },
);
departmentSchema.index(
  { organizationId: 1, status: 1, name: 1 },
  { name: 'department_organization_directory' },
);

const Department = mongoose.models.Department
  || mongoose.model('Department', departmentSchema);

export default Department;
