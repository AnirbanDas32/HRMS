import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { Department, Employee } from '../src/models/index.js';

function departmentCode(name) {
  const code = name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!code) {
    throw new Error(`Cannot generate a department code for "${name}".`);
  }
  return code;
}

async function backfillDepartments() {
  try {
    await connectDatabase();
    const employees = await Employee.find({})
      .select('_id organizationId department departmentId')
      .sort({ organizationId: 1, department: 1 })
      .lean();
    const departments = new Map();
    let linkedEmployees = 0;

    for (const employee of employees) {
      const key = `${employee.organizationId}:${employee.department}`;
      let department = departments.get(key);

      if (!department) {
        const code = departmentCode(employee.department);
        department = await Department.findOneAndUpdate({
          organizationId: employee.organizationId,
          branchId: null,
          code,
        }, {
          $setOnInsert: {
            organizationId: employee.organizationId,
            code,
            name: employee.department,
            status: 'active',
          },
        }, {
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
          setDefaultsOnInsert: true,
        });
        departments.set(key, department);
      }

      if (!employee.departmentId) {
        const result = await Employee.updateOne({
          _id: employee._id,
          organizationId: employee.organizationId,
          $or: [
            { departmentId: { $exists: false } },
            { departmentId: null },
          ],
        }, {
          $set: { departmentId: department._id },
        }, {
          runValidators: true,
        });
        linkedEmployees += result.modifiedCount;
      }
    }

    console.info(
      `Department backfill complete: ${departments.size} departments processed, `
      + `${linkedEmployees} employee links added.`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

backfillDepartments().catch((error) => {
  console.error(`Department backfill failed: ${error.message}`);
  process.exitCode = 1;
});
