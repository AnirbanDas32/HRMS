import mongoose from 'mongoose';

const { Schema } = mongoose;

const candidateSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  position: { type: String, required: true, trim: true, maxlength: 160 },
  department: { type: String, required: true, trim: true, maxlength: 160 },
  stage: {
    type: String,
    enum: ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'],
    default: 'applied',
    required: true,
  },
  source: { type: String, trim: true, maxlength: 100 },
}, { timestamps: true, strict: 'throw' });

candidateSchema.index(
  { organizationId: 1, email: 1, position: 1 },
  { unique: true, name: 'candidate_organization_email_position_unique' },
);

export default mongoose.models.Candidate || mongoose.model('Candidate', candidateSchema);
