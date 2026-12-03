import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  employeeId: {
    type: Schema.Types.ObjectId,
    ref: 'Employee',
  },
  roleId: {
    type: Schema.Types.ObjectId,
    ref: 'Role',
    required: true,
  },
  displayName: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 160,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
    minlength: 60,
    maxlength: 255,
  },
  status: {
    type: String,
    enum: ['invited', 'active', 'suspended', 'disabled'],
    default: 'invited',
    required: true,
  },
  lastLoginAt: {
    type: Date,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

userSchema.index(
  { organizationId: 1, email: 1 },
  { unique: true, name: 'user_organization_email_unique' },
);
userSchema.index(
  { organizationId: 1, status: 1, createdAt: -1 },
  { name: 'user_organization_status_created' },
);
userSchema.index(
  { organizationId: 1, roleId: 1 },
  { name: 'user_organization_role' },
);
userSchema.index(
  { organizationId: 1, employeeId: 1 },
  {
    unique: true,
    partialFilterExpression: { employeeId: { $type: 'objectId' } },
    name: 'user_organization_employee_unique',
  },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
