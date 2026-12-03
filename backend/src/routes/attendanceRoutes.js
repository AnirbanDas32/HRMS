import express from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validateBody.js';
import { Attendance, Employee, User } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

const attendanceSchema = z.object({
  employeeId: z.string().regex(/^[a-f\d]{24}$/i),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['present', 'late', 'absent', 'on_leave']).default('present'),
  checkInAt: z.string().datetime().optional(),
  checkOutAt: z.string().datetime().optional(),
  notes: z.string().trim().max(500).optional(),
}).strict();

const router = express.Router();
router.use(authenticate);
router.get('/', requirePermission('attendance:read'), async (request, response) => {
  const filter = { organizationId: request.auth.organizationId };
  const organizationAttendanceRoles = new Set([
    'organization-admin',
    'super-admin',
    'hr-admin',
  ]);
  if (!organizationAttendanceRoles.has(request.auth.roleKey)) {
    const user = await User.findOne({
      _id: request.auth.userId,
      organizationId: request.auth.organizationId,
      status: 'active',
    }).select('employeeId email').lean();
    const employee = user?.employeeId
      ? await Employee.findOne({
        _id: user.employeeId,
        organizationId: request.auth.organizationId,
      }).select('_id').lean()
      : await Employee.findOne({
        organizationId: request.auth.organizationId,
        workEmail: user?.email ?? request.auth.email,
      }).select('_id').lean();
    if (!employee) {
      throw httpError(409, 'Your account is not linked to an employee record');
    }
    filter.employeeId = employee._id;
  }

  const records = await Attendance.find(filter)
    .populate('employeeId', 'employeeNumber firstName lastName department')
    .sort({ date: -1 })
    .limit(500)
    .lean();
  response.status(200).json({ success: true, data: { records } });
});
router.post('/', requirePermission('attendance:manage'), validateBody(attendanceSchema), async (request, response) => {
  const record = await Attendance.findOneAndUpdate(
    {
      organizationId: request.auth.organizationId,
      employeeId: request.validatedBody.employeeId,
      date: request.validatedBody.date,
    },
    { $set: { ...request.validatedBody, organizationId: request.auth.organizationId } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );
  response.status(200).json({ success: true, data: { record } });
});

export default router;
