import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Branch,
  Department,
  Employee,
  EmployeeGroup,
  Holiday,
  Invitation,
  Leave,
  LeaveApproval,
  LeaveAttachment,
  LeaveBalance,
  LeaveBalanceTransaction,
  LeavePolicy,
  LeaveType,
  Organization,
  Permission,
  RefreshToken,
  Role,
  User,
  Attendance,
  Candidate,
  PayrollRun,
} from '../src/models/index.js';
import { initialPermissions, rolePermissionKeys } from '../src/constants/permissions.js';

const tenantModels = [
  Branch,
  Department,
  Employee,
  EmployeeGroup,
  Holiday,
  Invitation,
  Leave,
  LeaveApproval,
  LeaveAttachment,
  LeaveBalance,
  LeaveBalanceTransaction,
  LeavePolicy,
  LeaveType,
  RefreshToken,
  Role,
  User,
  Attendance,
  Candidate,
  PayrollRun,
];

function hasIndex(model, fields, options = {}) {
  return model.schema.indexes().some(([indexedFields, indexOptions]) => (
    JSON.stringify(indexedFields) === JSON.stringify(fields)
    && Object.entries(options).every(([key, value]) => indexOptions[key] === value)
  ));
}

test('organization-owned models require an immutable organization reference', () => {
  for (const model of tenantModels) {
    const organizationId = model.schema.path('organizationId');

    assert.ok(organizationId, `${model.modelName} must have organizationId`);
    assert.equal(organizationId.isRequired, true);
    assert.equal(organizationId.options.ref, 'Organization');
    assert.equal(organizationId.options.immutable, true);
  }
});

test('tenant lookups have compound uniqueness and directory indexes', () => {
  assert.ok(hasIndex(Organization, { slug: 1 }, { unique: true }));
  assert.ok(hasIndex(User, { organizationId: 1, email: 1 }, { unique: true }));
  assert.ok(hasIndex(Employee, { organizationId: 1, employeeNumber: 1 }, { unique: true }));
  assert.ok(hasIndex(Employee, { organizationId: 1, workEmail: 1 }, { unique: true }));
  assert.ok(hasIndex(Employee, { organizationId: 1, departmentId: 1, branchId: 1, employmentStatus: 1 }));
  assert.ok(hasIndex(Role, { organizationId: 1, key: 1 }, { unique: true }));
  assert.ok(hasIndex(RefreshToken, { tokenHash: 1 }, { unique: true }));
  assert.ok(hasIndex(RefreshToken, { expiresAt: 1 }, { expireAfterSeconds: 0 }));
  assert.ok(hasIndex(Invitation, { tokenHash: 1 }, { unique: true }));
  assert.ok(hasIndex(Invitation, { expiresAt: 1 }, { expireAfterSeconds: 0 }));
  assert.ok(hasIndex(Branch, { organizationId: 1, code: 1 }, { unique: true }));
  assert.ok(hasIndex(Department, { organizationId: 1, branchId: 1, code: 1 }, { unique: true }));
  assert.ok(hasIndex(EmployeeGroup, { organizationId: 1, code: 1 }, { unique: true }));
  assert.ok(hasIndex(LeaveType, { organizationId: 1, code: 1 }, { unique: true }));
  assert.ok(hasIndex(LeaveBalance, {
    organizationId: 1,
    employeeId: 1,
    leaveTypeId: 1,
    financialYearStart: 1,
  }, { unique: true }));
  assert.ok(hasIndex(LeaveBalanceTransaction, {
    organizationId: 1,
    idempotencyKey: 1,
  }, { unique: true }));
  assert.ok(hasIndex(LeaveApproval, {
    organizationId: 1,
    leaveId: 1,
    sequence: 1,
  }, { unique: true }));
  assert.ok(hasIndex(Holiday, {
    organizationId: 1,
    date: 1,
    scope: 1,
    branchId: 1,
    departmentId: 1,
  }, { unique: true }));
  assert.ok(hasIndex(LeaveAttachment, {
    organizationId: 1,
    storageProvider: 1,
    storageKey: 1,
  }, { unique: true }));
});

test('users and refresh tokens only expose hashes as credential fields', () => {
  assert.equal(User.schema.path('password'), undefined);
  assert.equal(User.schema.path('passwordHash').options.select, false);
  assert.equal(RefreshToken.schema.path('token'), undefined);
  assert.equal(RefreshToken.schema.path('tokenHash').options.select, false);
  assert.equal(Invitation.schema.path('token'), undefined);
  assert.equal(Invitation.schema.path('tokenHash').options.select, false);
});

test('roles reference the global permission catalog', () => {
  assert.equal(Role.schema.path('permissionIds').embeddedSchemaType.options.ref, 'Permission');
  assert.equal(Permission.schema.path('resource').isRequired, true);
  assert.equal(Permission.schema.path('action').isRequired, true);
  assert.equal(Permission.schema.path('organizationId'), undefined);
});

test('permission catalog covers initial role assignments', () => {
  const permissionKeys = new Set(initialPermissions.map((permission) => permission.key));

  for (const keys of Object.values(rolePermissionKeys)) {
    for (const key of keys) {
      assert.ok(permissionKeys.has(key), `${key} must exist in the permission catalog`);
    }
  }
});

test('tenant-owned records fail validation when organizationId is omitted', async () => {
  const record = new Role({ key: 'employee', name: 'Employee' });

  await assert.rejects(record.validate(), (error) => {
    assert.ok(error.errors.organizationId);
    return true;
  });
});

test('employees require a department reference and allow optional branch and group references', () => {
  assert.equal(Employee.schema.path('departmentId').isRequired, true);
  assert.equal(Employee.schema.path('departmentId').options.ref, 'Department');
  assert.equal(Employee.schema.path('branchId').options.ref, 'Branch');
  assert.equal(Employee.schema.path('employeeGroupId').options.ref, 'EmployeeGroup');
});
