import mongoose from 'mongoose';

const { Schema } = mongoose;

const employeeSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  departmentId: {
    type: Schema.Types.ObjectId,
    ref: 'Department',
    required: true,
  },
  branchId: {
    type: Schema.Types.ObjectId,
    ref: 'Branch',
  },
  employeeGroupId: {
    type: Schema.Types.ObjectId,
    ref: 'EmployeeGroup',
  },
  employeeNumber: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    maxlength: 40,
  },
  firstName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 80,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 80,
  },
  workEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  department: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  jobTitle: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
  },
  employmentStatus: {
    type: String,
    enum: ['active', 'on_leave', 'terminated'],
    default: 'active',
    required: true,
  },
  hireDate: {
    type: Date,
    required: true,
  },
  managerId: {
    type: Schema.Types.ObjectId,
    ref: 'Employee',
  },
}, {
  timestamps: true,
  strict: 'throw',
});

employeeSchema.index(
  { organizationId: 1, employeeNumber: 1 },
  { unique: true, name: 'employee_organization_number_unique' },
);
employeeSchema.index(
  { organizationId: 1, workEmail: 1 },
  { unique: true, name: 'employee_organization_email_unique' },
);
employeeSchema.index(
  { organizationId: 1, department: 1, employmentStatus: 1, lastName: 1, firstName: 1 },
  { name: 'employee_organization_directory' },
);
employeeSchema.index(
  { organizationId: 1, departmentId: 1, branchId: 1, employmentStatus: 1 },
  { name: 'employee_organization_structure' },
);
employeeSchema.index(
  { organizationId: 1, employeeGroupId: 1, employmentStatus: 1 },
  { name: 'employee_organization_group' },
);
employeeSchema.index(
  { organizationId: 1, managerId: 1, employmentStatus: 1 },
  { name: 'employee_organization_manager' },
);

const Employee = mongoose.models.Employee
  || mongoose.model('Employee', employeeSchema);

export default Employee;
