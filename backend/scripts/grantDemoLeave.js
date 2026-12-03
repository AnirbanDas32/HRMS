import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { environment } from '../src/config/environment.js';
import {
  Employee,
  LeaveBalanceTransaction,
  LeaveType,
  Organization,
  Role,
  User,
} from '../src/models/index.js';
import { adjustLeaveBalance } from '../src/services/leaveService.js';

async function grantDemoLeave() {
  if (environment.nodeEnv === 'production') {
    throw new Error('Demo leave grants are disabled in production.');
  }

  await connectDatabase();
  const organization = await Organization.findOne({ slug: 'rmcs-demo' }).select('_id').lean();
  if (!organization) throw new Error('The rmcs-demo organization was not found.');

  const [leaveType, adminRole] = await Promise.all([
    LeaveType.findOne({
      organizationId: organization._id,
      code: 'ANNUAL',
      classification: 'paid',
      status: 'active',
    }).select('_id'),
    Role.findOne({
      organizationId: organization._id,
      key: 'organization-admin',
    }).select('_id'),
  ]);
  if (!leaveType || !adminRole) {
    throw new Error('Active Annual Leave or Organization Admin role is missing.');
  }

  const adminUser = await User.findOne({
    organizationId: organization._id,
    roleId: adminRole._id,
    status: 'active',
  }).select('_id');
  if (!adminUser) throw new Error('An active organization administrator was not found.');

  const employees = await Employee.find({
    organizationId: organization._id,
    employmentStatus: { $ne: 'terminated' },
  }).select('_id employeeNumber').sort({ employeeNumber: 1 }).lean();
  let granted = 0;
  let alreadyGranted = 0;

  for (const employee of employees) {
    const idempotencyKey = `rmcs-demo-annual-topup-v1-${employee.employeeNumber}`;
    const existing = await LeaveBalanceTransaction.exists({
      organizationId: organization._id,
      idempotencyKey,
    });
    if (existing) {
      alreadyGranted += 1;
      continue;
    }

    await adjustLeaveBalance({
      organizationId: organization._id,
      userId: adminUser._id,
      roleKey: 'organization-admin',
    }, {
      employeeId: employee._id.toString(),
      leaveTypeId: leaveType._id.toString(),
      amountHalfDayUnits: 10,
      idempotencyKey,
      note: 'One-time demo grant: 5 additional Annual Leave days.',
    });
    granted += 1;
  }

  console.info(
    `Annual Leave top-up complete: ${granted} employees granted 5 days; ${alreadyGranted} already had this grant.`,
  );
}

grantDemoLeave()
  .catch((error) => {
    console.error(`Demo leave grant failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
