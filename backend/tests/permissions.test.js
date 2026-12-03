import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rolePermissionKeys } from '../src/constants/permissions.js';

test('employee permissions exclude organization-wide employee and user data', () => {
  assert.equal(rolePermissionKeys.employee.includes('leave:create'), true);
  assert.equal(rolePermissionKeys.employee.includes('leave:read'), true);
  assert.equal(rolePermissionKeys.employee.includes('employees:read'), false);
  assert.equal(rolePermissionKeys.employee.includes('users:read'), false);
  assert.equal(rolePermissionKeys.employee.includes('attendance:read'), false);
  assert.equal(rolePermissionKeys.employee.includes('payroll:read'), false);
});

test('HR Admin manages HR operations without organization user or role administration', () => {
  assert.equal(rolePermissionKeys['hr-admin'].includes('employees:read'), true);
  assert.equal(rolePermissionKeys['hr-admin'].includes('leave:policies:manage'), true);
  assert.equal(rolePermissionKeys['hr-admin'].includes('attendance:manage'), true);
  assert.equal(rolePermissionKeys['hr-admin'].includes('users:invite'), false);
  assert.equal(rolePermissionKeys['hr-admin'].includes('organization:settings:manage'), false);
});

test('Organization Admin manages access/settings while Super Admin has all organization permissions', () => {
  assert.equal(rolePermissionKeys['organization-admin'].includes('users:invite'), true);
  assert.equal(rolePermissionKeys['organization-admin'].includes('organization:settings:manage'), true);
  assert.equal(rolePermissionKeys['organization-admin'].includes('leave:approvals:decide'), true);
  assert.equal(rolePermissionKeys['organization-admin'].includes('employees:read'), false);
  assert.equal(rolePermissionKeys['organization-admin'].includes('leave:policies:manage'), false);
  assert.equal(rolePermissionKeys['organization-admin'].includes('payroll:manage'), false);
  assert.equal(rolePermissionKeys['super-admin'].includes('employees:read'), true);
  assert.equal(rolePermissionKeys['super-admin'].includes('payroll:manage'), true);
});
