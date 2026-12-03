import mongoose from 'mongoose';

const { Schema } = mongoose;

const permissionSchema = new Schema({
  key: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9][a-z0-9:_-]*$/,
    maxlength: 100,
  },
  resource: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 60,
  },
  action: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 60,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 300,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

permissionSchema.index({ key: 1 }, { unique: true, name: 'permission_key_unique' });
permissionSchema.index(
  { resource: 1, action: 1 },
  { unique: true, name: 'permission_resource_action_unique' },
);

const Permission = mongoose.models.Permission
  || mongoose.model('Permission', permissionSchema);

export default Permission;
