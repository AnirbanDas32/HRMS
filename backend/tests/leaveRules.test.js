import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateAccruedHalfDayUnits,
  calculateLeaveUnits,
  getFinancialYearRange,
  indiaToday,
  parseDateOnly,
  selectApplicablePolicy,
} from '../src/services/leaveRules.js';
import {
  leavePolicySchema,
  leaveRequestSchema,
} from '../src/validators/leaveValidators.js';

test('leave business date follows India Standard Time across UTC midnight', () => {
  const beforeIndiaMidnight = indiaToday(new Date('2026-01-01T17:59:00.000Z'));
  const afterIndiaMidnight = indiaToday(new Date('2026-01-01T18:30:00.000Z'));

  assert.equal(beforeIndiaMidnight.toISOString().slice(0, 10), '2026-01-01');
  assert.equal(afterIndiaMidnight.toISOString().slice(0, 10), '2026-01-02');
});

test('leave-day calculation excludes weekends and scoped holidays without double counting', () => {
  const result = calculateLeaveUnits(
    parseDateOnly('2026-11-27'),
    parseDateOnly('2026-11-30'),
    new Set(['2026-11-28', '2026-11-30']),
    false,
  );

  assert.deepEqual(result, {
    totalCalendarDays: 4,
    excludedWeekendDays: 2,
    excludedHolidayDays: 1,
    workingDays: 1,
    requestedHalfDayUnits: 2,
  });
});

test('half-day calculations accept one working day and reject non-working dates', () => {
  const result = calculateLeaveUnits(
    parseDateOnly('2026-11-23'),
    parseDateOnly('2026-11-23'),
    new Set(),
    true,
  );
  assert.equal(result.requestedHalfDayUnits, 1);
  assert.throws(
    () => calculateLeaveUnits(
      parseDateOnly('2026-11-28'),
      parseDateOnly('2026-11-28'),
      new Set(),
      true,
    ),
    /do not include a working day/,
  );
});

test('half-day portions support 0.5 or 1.5 working days only', () => {
  const halfDayAndFullDay = calculateLeaveUnits(
    parseDateOnly('2026-11-23'),
    parseDateOnly('2026-11-24'),
    new Set(),
    '2026-11-24',
  );
  assert.equal(halfDayAndFullDay.requestedHalfDayUnits, 3);

  assert.throws(
    () => calculateLeaveUnits(
      parseDateOnly('2026-11-23'),
      parseDateOnly('2026-11-25'),
      new Set(),
      '2026-11-25',
    ),
    /at most two working days/,
  );
  assert.throws(
    () => calculateLeaveUnits(
      parseDateOnly('2026-11-23'),
      parseDateOnly('2026-11-24'),
      new Set(),
      '2026-11-22',
    ),
    /must be on a working day within the request dates/,
  );
});

test('financial-year boundaries and monthly accrual use the configured start month', () => {
  const range = getFinancialYearRange(parseDateOnly('2026-06-30'), 7);
  assert.equal(range.start.toISOString().slice(0, 10), '2025-07-01');
  assert.equal(range.end.toISOString().slice(0, 10), '2026-06-30');

  const policy = {
    accrualFrequency: 'monthly',
    annualAllocationHalfDayUnits: 24,
    effectiveFrom: parseDateOnly('2025-07-01'),
  };
  assert.equal(
    calculateAccruedHalfDayUnits(policy, range.start, parseDateOnly('2025-11-23')),
    8,
  );
});

test('policy selection prefers the narrowest applicable scope', () => {
  const employee = {
    branchId: 'branch-1',
    departmentId: 'department-1',
    employeeGroupId: 'group-1',
  };
  const policy = (scope, reference, effectiveFrom) => ({
    scope,
    ...(scope === 'branch' ? { branchId: reference } : {}),
    ...(scope === 'department' ? { departmentId: reference } : {}),
    ...(scope === 'employee_group' ? { employeeGroupId: reference } : {}),
    effectiveFrom: parseDateOnly(effectiveFrom),
  });
  const selected = selectApplicablePolicy([
    policy('organization', undefined, '2026-01-01'),
    policy('department', 'department-1', '2026-01-01'),
    policy('employee_group', 'group-1', '2025-01-01'),
  ], employee);

  assert.equal(selected.scope, 'employee_group');
});

test('leave request validation rejects impossible dates and inconsistent half-day data', () => {
  const valid = {
    leaveTypeId: '507f1f77bcf86cd799439011',
    startDate: '2026-11-23',
    endDate: '2026-11-23',
    isHalfDay: true,
    halfDayDate: '2026-11-23',
    halfDaySession: 'first_half',
    reason: 'Appointment',
  };
  assert.equal(leaveRequestSchema.safeParse(valid).success, true);
  assert.equal(leaveRequestSchema.safeParse({
    ...valid,
    startDate: '2026-02-31',
  }).success, false);
  assert.equal(leaveRequestSchema.safeParse({
    ...valid,
    halfDaySession: undefined,
  }).success, false);
  assert.equal(leaveRequestSchema.safeParse({
    ...valid,
    startDate: '2026-11-23',
    endDate: '2026-11-24',
    halfDayDate: '2026-11-25',
  }).success, false);
});

test('policy validation requires a coherent scope and a unique approval sequence', () => {
  const policy = {
    leaveTypeId: '507f1f77bcf86cd799439011',
    name: 'Annual leave',
    scope: 'organization',
    effectiveFrom: '2026-01-01',
    financialYearStartMonth: 1,
    annualAllocationHalfDayUnits: 20,
    accrualFrequency: 'annual',
    minimumNoticeCalendarDays: 0,
    minimumServiceDays: 0,
    allowPastDateApplications: false,
    allowHalfDays: true,
    allowNegativeBalance: false,
    carryForwardAllowed: false,
    carryForwardLimitHalfDayUnits: 0,
    encashmentEligible: false,
    approvalSteps: [
      { sequence: 1, approverType: 'role', roleKey: 'hr-admin' },
      { sequence: 1, approverType: 'manager' },
    ],
  };

  assert.equal(leavePolicySchema.safeParse(policy).success, false);
  assert.equal(leavePolicySchema.safeParse({
    ...policy,
    scope: 'department',
    departmentId: undefined,
    approvalSteps: [{ sequence: 1, approverType: 'manager' }],
  }).success, false);
});
