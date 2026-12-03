import mongoose from 'mongoose';

const { Schema } = mongoose;

const branchSchema = new Schema({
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
  timeZone: {
    type: String,
    trim: true,
    maxlength: 100,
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

branchSchema.index(
  { organizationId: 1, code: 1 },
  { unique: true, name: 'branch_organization_code_unique' },
);
branchSchema.index(
  { organizationId: 1, name: 1 },
  { unique: true, name: 'branch_organization_name_unique' },
);

const Branch = mongoose.models.Branch || mongoose.model('Branch', branchSchema);

export default Branch;
