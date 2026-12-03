import mongoose from 'mongoose';

const { Schema } = mongoose;

const leaveAttachmentSchema = new Schema({
  organizationId: {
    type: Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    immutable: true,
  },
  leaveId: {
    type: Schema.Types.ObjectId,
    ref: 'Leave',
    required: true,
    immutable: true,
  },
  uploadedByUserId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true,
  },
  storageProvider: {
    type: String,
    required: true,
    trim: true,
    maxlength: 40,
    immutable: true,
  },
  storageKey: {
    type: String,
    required: true,
    trim: true,
    maxlength: 512,
    immutable: true,
  },
  originalName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 255,
    immutable: true,
  },
  contentType: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
    immutable: true,
  },
  sizeBytes: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger,
    immutable: true,
  },
  checksumSha256: {
    type: String,
    required: true,
    match: /^[a-f0-9]{64}$/,
    immutable: true,
  },
  scanStatus: {
    type: String,
    enum: ['pending', 'clean', 'quarantined'],
    default: 'pending',
    required: true,
  },
}, {
  timestamps: { createdAt: true, updatedAt: false },
  strict: 'throw',
});

leaveAttachmentSchema.index(
  { organizationId: 1, storageProvider: 1, storageKey: 1 },
  { unique: true, name: 'leave_attachment_storage_key_unique' },
);
leaveAttachmentSchema.index(
  { organizationId: 1, leaveId: 1, createdAt: 1 },
  { name: 'leave_attachment_history' },
);

const LeaveAttachment = mongoose.models.LeaveAttachment
  || mongoose.model('LeaveAttachment', leaveAttachmentSchema);

export default LeaveAttachment;
