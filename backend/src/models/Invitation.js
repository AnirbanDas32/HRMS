import mongoose from 'mongoose';

const { Schema } = mongoose;

const invitationSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  invitedByUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  roleId: {
    type: Schema.Types.ObjectId,
    ref: 'Role',
    required: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    maxlength: 254,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  tokenHash: {
    type: String,
    required: true,
    select: false,
    minlength: 64,
    maxlength: 64,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  acceptedAt: {
    type: Date,
    default: null,
  },
  revokedAt: {
    type: Date,
    default: null,
  },
  claimId: {
    type: String,
    default: null,
    select: false,
  },
  claimExpiresAt: {
    type: Date,
    default: null,
    select: false,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

invitationSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'invitation_token_hash_unique' },
);
invitationSchema.index(
  { organizationId: 1, email: 1 },
  {
    unique: true,
    partialFilterExpression: { acceptedAt: null, revokedAt: null },
    name: 'invitation_pending_organization_email_unique',
  },
);
invitationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'invitation_expiry_ttl' },
);

const Invitation = mongoose.models.Invitation
  || mongoose.model('Invitation', invitationSchema);

export default Invitation;
