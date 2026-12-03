import mongoose from 'mongoose';

const { Schema } = mongoose;

const organizationSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },
  legalName: {
    type: String,
    trim: true,
    maxlength: 160,
  },
  slug: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    maxlength: 80,
  },
  contactEmail: {
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  status: {
    type: String,
    enum: ['active', 'suspended'],
    default: 'active',
    required: true,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

organizationSchema.index({ slug: 1 }, { unique: true, name: 'organization_slug_unique' });
organizationSchema.index({ status: 1, createdAt: -1 }, { name: 'organization_status_created' });

const Organization = mongoose.models.Organization
  || mongoose.model('Organization', organizationSchema);

export default Organization;
