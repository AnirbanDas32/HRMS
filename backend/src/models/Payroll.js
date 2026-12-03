import mongoose from 'mongoose';

const { Schema } = mongoose;

const payrollRunSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, immutable: true },
  period: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
  payDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ['draft', 'processing', 'approved', 'paid'],
    default: 'draft',
    required: true,
  },
  employeeCount: { type: Number, min: 0, default: 0 },
  grossAmount: { type: Number, min: 0, default: 0 },
  createdByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
}, { timestamps: true, strict: 'throw' });

payrollRunSchema.index(
  { organizationId: 1, period: 1 },
  { unique: true, name: 'payroll_organization_period_unique' },
);

export default mongoose.models.PayrollRun || mongoose.model('PayrollRun', payrollRunSchema);
