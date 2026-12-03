import mongoose from 'mongoose';

const { Schema } = mongoose;

const attendanceSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, immutable: true },
  employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, immutable: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  checkInAt: { type: Date },
  checkOutAt: { type: Date },
  status: {
    type: String,
    enum: ['present', 'late', 'absent', 'on_leave'],
    default: 'present',
    required: true,
  },
  notes: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true, strict: 'throw' });

attendanceSchema.index(
  { organizationId: 1, employeeId: 1, date: 1 },
  { unique: true, name: 'attendance_organization_employee_date_unique' },
);
attendanceSchema.index(
  { organizationId: 1, date: 1, status: 1 },
  { name: 'attendance_organization_date_status' },
);

export default mongoose.models.Attendance || mongoose.model('Attendance', attendanceSchema);
