import { createInterface } from 'node:readline';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { environment } from '../src/config/environment.js';
import {
  Department,
  Employee,
  LeavePolicy,
  LeaveType,
  Organization,
  Role,
  User,
} from '../src/models/index.js';
import { hashPassword } from '../src/utils/passwords.js';

const demoEmployees = [
  {
    employeeNumber: 'RMCS-1001',
    firstName: 'Maya',
    lastName: 'Patel',
    workEmail: 'maya.patel@example.test',
    department: 'Executive',
    jobTitle: 'Chief Executive Officer',
    hireDate: '2020-03-16',
  },
  {
    employeeNumber: 'RMCS-1002',
    firstName: 'Olivia',
    lastName: 'Martinez',
    workEmail: 'olivia.martinez@example.test',
    department: 'People & Culture',
    jobTitle: 'People Director',
    hireDate: '2021-08-02',
    managerNumber: 'RMCS-1001',
  },
  {
    employeeNumber: 'RMCS-1003',
    firstName: 'Ethan',
    lastName: 'Chen',
    workEmail: 'ethan.chen@example.test',
    department: 'Engineering',
    jobTitle: 'Engineering Manager',
    hireDate: '2021-01-11',
    managerNumber: 'RMCS-1001',
  },
  {
    employeeNumber: 'RMCS-1004',
    firstName: 'Lucas',
    lastName: 'Bernard',
    workEmail: 'lucas.bernard@example.test',
    department: 'Product & Design',
    jobTitle: 'Product Manager',
    hireDate: '2022-05-09',
    managerNumber: 'RMCS-1001',
  },
  {
    employeeNumber: 'RMCS-1005',
    firstName: 'Amara',
    lastName: 'Okafor',
    workEmail: 'amara.okafor@example.test',
    department: 'People & Culture',
    jobTitle: 'HR Manager',
    hireDate: '2023-02-20',
    managerNumber: 'RMCS-1002',
  },
  {
    employeeNumber: 'RMCS-1006',
    firstName: 'Sofia',
    lastName: 'Martinez',
    workEmail: 'sofia.martinez@example.test',
    department: 'People & Culture',
    jobTitle: 'People Partner',
    hireDate: '2023-11-06',
    managerNumber: 'RMCS-1002',
  },
  {
    employeeNumber: 'RMCS-1007',
    firstName: 'Noah',
    lastName: 'Williams',
    workEmail: 'noah.williams@example.test',
    department: 'Engineering',
    jobTitle: 'Senior Software Engineer',
    hireDate: '2024-01-15',
    managerNumber: 'RMCS-1003',
  },
  {
    employeeNumber: 'RMCS-1008',
    firstName: 'Priya',
    lastName: 'Shah',
    workEmail: 'priya.shah@example.test',
    department: 'Engineering',
    jobTitle: 'Data Analyst',
    hireDate: '2024-06-03',
    managerNumber: 'RMCS-1003',
  },
  {
    employeeNumber: 'RMCS-1009',
    firstName: 'Mia',
    lastName: 'Thompson',
    workEmail: 'mia.thompson@example.test',
    department: 'Sales',
    jobTitle: 'Sales Manager',
    hireDate: '2022-09-12',
    managerNumber: 'RMCS-1001',
  },
  {
    employeeNumber: 'RMCS-1010',
    firstName: 'Jordan',
    lastName: 'Lee',
    workEmail: 'jordan.lee@example.test',
    department: 'People & Culture',
    jobTitle: 'Recruiter',
    hireDate: '2025-01-20',
    managerNumber: 'RMCS-1002',
  },
  {
    employeeNumber: 'RMCS-1011',
    firstName: 'Kai',
    lastName: 'Wilson',
    workEmail: 'kai.wilson@example.test',
    department: 'Finance',
    jobTitle: 'Financial Analyst',
    employmentStatus: 'on_leave',
    hireDate: '2025-04-14',
    managerNumber: 'RMCS-1001',
  },
  {
    employeeNumber: 'RMCS-1012',
    firstName: 'Ava',
    lastName: 'Johnson',
    workEmail: 'ava.johnson@example.test',
    department: 'Customer Support',
    jobTitle: 'Support Team Lead',
    hireDate: '2024-10-07',
    managerNumber: 'RMCS-1001',
  },
  {
    employeeNumber: 'RMCS-1013',
    firstName: 'Ari',
    lastName: 'Kim',
    workEmail: 'ari.kim@example.test',
    department: 'Customer Support',
    jobTitle: 'Support Specialist',
    hireDate: '2025-06-16',
    managerNumber: 'RMCS-1012',
  },
];

function askOrganizationSlug() {
  const commandLineSlug = process.argv[2];
  if (commandLineSlug) {
    return Promise.resolve(commandLineSlug.trim().toLowerCase());
  }

  if (!process.stdin.isTTY) {
    throw new Error('Run this command in an interactive terminal.');
  }

  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    prompt.question('Organization slug to seed: ', (answer) => {
      prompt.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

async function seedDemoData() {
  if (environment.nodeEnv === 'production') {
    throw new Error('Demo account seeding is disabled in production.');
  }

  const slug = await askOrganizationSlug();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('Enter a valid organization slug.');
  }

  try {
    await connectDatabase();

    const organization = await Organization.findOne({ slug }).select('_id name').lean();
    if (!organization) {
      throw new Error(`Organization "${slug}" was not found. Run npm run provision:admin first.`);
    }

    const departmentIds = new Map();
    const departmentNames = [...new Set(demoEmployees.map((employee) => employee.department))];
    for (const name of departmentNames) {
      const code = name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
      const department = await Department.findOneAndUpdate({
        organizationId: organization._id,
        branchId: null,
        code,
      }, {
        $setOnInsert: {
          organizationId: organization._id,
          code,
          name,
          status: 'active',
        },
      }, {
        upsert: true,
        returnDocument: 'after',
        runValidators: true,
        setDefaultsOnInsert: true,
      });
      departmentIds.set(name, department._id);
    }

    const employeeNumbers = demoEmployees.map((employee) => employee.employeeNumber);
    const workEmails = demoEmployees.map((employee) => employee.workEmail);
    const existingEmployees = await Employee.find({
      organizationId: organization._id,
      $or: [
        { employeeNumber: { $in: employeeNumbers } },
        { workEmail: { $in: workEmails } },
      ],
    }).select('_id employeeNumber workEmail').lean();

    const employeesByNumber = new Map(
      existingEmployees.map((employee) => [employee.employeeNumber, employee]),
    );
    const employeesByEmail = new Map(
      existingEmployees.map((employee) => [employee.workEmail, employee]),
    );

    for (const employee of demoEmployees) {
      const emailMatch = employeesByEmail.get(employee.workEmail);
      if (emailMatch && emailMatch.employeeNumber !== employee.employeeNumber) {
        throw new Error(
          `Cannot seed ${employee.employeeNumber}: ${employee.workEmail} belongs to `
          + `${emailMatch.employeeNumber}. No records were changed.`,
        );
      }
    }

    const employeeIds = new Map(demoEmployees.map((employee) => [
      employee.employeeNumber,
      employeesByNumber.get(employee.employeeNumber)?._id ?? new mongoose.Types.ObjectId(),
    ]));
    let insertedCount = 0;

    for (const employee of demoEmployees) {
      const { managerNumber, ...employeeFields } = employee;
      const managerId = managerNumber ? employeeIds.get(managerNumber) : undefined;
      const insertFields = {
        _id: employeeIds.get(employee.employeeNumber),
        organizationId: organization._id,
        ...employeeFields,
        departmentId: departmentIds.get(employeeFields.department),
        ...(managerId ? { managerId } : {}),
      };
      const result = await Employee.updateOne(
        {
          organizationId: organization._id,
          employeeNumber: employee.employeeNumber,
        },
        { $setOnInsert: insertFields },
        { upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
      insertedCount += result.upsertedCount;
    }

    const employeeRole = await Role.findOne({
      organizationId: organization._id,
      key: 'employee',
    }).select('_id');
    const adminRole = await Role.findOne({
      organizationId: organization._id,
      key: 'organization-admin',
    }).select('_id');
    if (!employeeRole || !adminRole) {
      throw new Error('RBAC roles are missing. Run npm run sync:rbac first.');
    }

    const credentials = [];
    for (const employee of demoEmployees) {
      const existingUser = await User.exists({
        organizationId: organization._id,
        email: employee.workEmail,
      });
      if (existingUser) {
        continue;
      }
      const password = `RMCS-${randomBytes(9).toString('base64url')}`;
      const employeeRecord = await Employee.findOne({
        organizationId: organization._id,
        employeeNumber: employee.employeeNumber,
      }).select('_id');
      const roleId = employee.employeeNumber === 'RMCS-1001' ? adminRole._id : employeeRole._id;
      await User.findOneAndUpdate(
        {
          organizationId: organization._id,
          email: employee.workEmail,
        },
        {
          $set: {
            employeeId: employeeRecord._id,
            roleId,
            displayName: `${employee.firstName} ${employee.lastName}`,
            passwordHash: await hashPassword(password),
            status: 'active',
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
      credentials.push({
        employeeNumber: employee.employeeNumber,
        name: `${employee.firstName} ${employee.lastName}`,
        email: employee.workEmail,
        role: employee.employeeNumber === 'RMCS-1001' ? 'Organization Admin' : 'Employee',
        password,
      });
    }

    if (credentials.length > 0) {
      const credentialsPath = path.resolve(
        process.cwd(),
        'user-credentials-testing.txt',
      );
      const lines = [
        'RMCS Local Testing Credentials',
        '==============================',
        `Organization: ${organization.name}`,
        `Organization slug: ${slug}`,
        'URL: http://localhost:5173',
        '',
        'Fictional accounts for local testing only.',
        'Keep this file private. Regeneration does not overwrite existing passwords.',
        '',
        ...credentials.flatMap((credential) => [
          `${credential.employeeNumber} | ${credential.name}`,
          `Role: ${credential.role}`,
          `Email: ${credential.email}`,
          `Password: ${credential.password}`,
          '',
        ]),
      ];
      fs.writeFileSync(credentialsPath, `${lines.join('\n')}\n`, 'utf8');
      console.info(`Created/updated testing credentials at ${credentialsPath}`);
    } else {
      console.info('All demo users already have login accounts; existing passwords were preserved.');
    }

    if (slug === 'rmcs-demo') {
      const currentYear = new Intl.DateTimeFormat('en', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
      }).format(new Date());
      const effectiveFrom = new Date(Date.UTC(Number(currentYear), 0, 1));
      const demoLeaveTypes = [
        {
          code: 'ANNUAL',
          name: 'Annual Leave',
          description: 'Demo paid leave with a seeded annual entitlement.',
          classification: 'paid',
        },
        {
          code: 'UNPAID',
          name: 'Unpaid Leave',
          description: 'Demo unpaid leave; no balance is deducted.',
          classification: 'unpaid',
        },
      ];

      for (const typeData of demoLeaveTypes) {
        const leaveType = await LeaveType.findOneAndUpdate(
          { organizationId: organization._id, code: typeData.code },
          {
            $setOnInsert: {
              organizationId: organization._id,
              ...typeData,
              status: 'active',
              isSystem: false,
            },
          },
          {
            upsert: true,
            returnDocument: 'after',
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        );
        const existingPolicy = await LeavePolicy.findOne({
          organizationId: organization._id,
          leaveTypeId: leaveType._id,
          scope: 'organization',
          effectiveFrom,
        });
        if (!existingPolicy) {
          await LeavePolicy.create({
            organizationId: organization._id,
            leaveTypeId: leaveType._id,
            name: `${typeData.name} Demo Policy`,
            scope: 'organization',
            effectiveFrom,
            financialYearStartMonth: 1,
            annualAllocationHalfDayUnits: typeData.classification === 'paid' ? 40 : 0,
            accrualFrequency: typeData.classification === 'paid' ? 'monthly' : 'none',
            minimumNoticeCalendarDays: 0,
            minimumServiceDays: 0,
            allowPastDateApplications: false,
            allowHalfDays: true,
            allowNegativeBalance: false,
            carryForwardAllowed: false,
            carryForwardLimitHalfDayUnits: 0,
            encashmentEligible: false,
            approvalSteps: [{
              sequence: 1,
              approverType: 'role',
              roleKey: 'organization-admin',
              required: true,
            }],
            status: 'active',
          });
        }
      }
      console.info('Demo Annual Leave and Unpaid Leave types and policies are active.');
    }

    console.info(
      `Demo data for "${organization.name}": ${insertedCount} employees added, `
      + `${demoEmployees.length - insertedCount} already existed and were preserved.`,
    );
    console.info('Sample records use fictional names and reserved .test email addresses.');
  } finally {
    await mongoose.disconnect();
  }
}

seedDemoData().catch((error) => {
  console.error(`Demo data seeding failed: ${error.message}`);
  process.exitCode = 1;
});
