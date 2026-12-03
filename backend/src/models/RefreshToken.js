import mongoose from 'mongoose';

const { Schema } = mongoose;

const refreshTokenSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  tokenHash: {
    type: String,
    required: true,
    select: false,
    minlength: 64,
    maxlength: 128,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  revokedAt: {
    type: Date,
    default: null,
  },
  replacedByTokenId: {
    type: Schema.Types.ObjectId,
    ref: 'RefreshToken',
    default: null,
  },
}, {
  timestamps: true,
  strict: 'throw',
});

refreshTokenSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'refresh_token_hash_unique' },
);
refreshTokenSchema.index(
  { organizationId: 1, userId: 1, expiresAt: 1 },
  { name: 'refresh_token_organization_user_expiry' },
);
refreshTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'refresh_token_expiry_ttl' },
);

const RefreshToken = mongoose.models.RefreshToken
  || mongoose.model('RefreshToken', refreshTokenSchema);

export default RefreshToken;
