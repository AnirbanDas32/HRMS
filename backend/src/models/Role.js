import mongoose from 'mongoose';

const { Schema } = mongoose;

const roleSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  key: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9][a-z0-9:_-]*$/,
    maxlength: 80,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500,
  },
  permissionIds: [{
    type: Schema.Types.ObjectId,
    ref: 'Permission',
  }],
  isSystem: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

roleSchema.index(
  { organizationId: 1, key: 1 },
  { unique: true, name: 'role_organization_key_unique' },
);
roleSchema.index(
  { organizationId: 1, name: 1 },
  { unique: true, name: 'role_organization_name_unique' },
);

const Role = mongoose.models.Role || mongoose.model('Role', roleSchema);

export default Role;
