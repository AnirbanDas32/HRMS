import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { test } from 'node:test';
import { Leave, LeaveApproval, LeaveBalance } from '../src/models/index.js';

const objectId = () => new mongoose.Types.ObjectId();

test('half-day leave requires one half-day unit and a session', async () => {
  const leave = new Leave({
    organizationId: objectId(),
    employeeId: objectId(),
    submittedByUserId: objectId(),
    leaveTypeId: objectId(),
    leavePolicyId: objectId(),
    startDate: new Date('2026-12-01T00:00:00.000Z'),
    endDate: new Date('2026-12-01T00:00:00.000Z'),
    isHalfDay: true,
    halfDayDate: new Date('2026-12-01T00:00:00.000Z'),
    reason: 'Personal appointment',
    totalCalendarDays: 1,
    excludedWeekendDays: 0,
    excludedHolidayDays: 0,
    requestedHalfDayUnits: 1,
  });

  await assert.rejects(leave.validate(), (error) => {
    assert.ok(error.errors.halfDaySession);
    return true;
  });
});

test('half-day leave supports one full working day plus a half day', async () => {
  const leave = new Leave({
    organizationId: objectId(),
    employeeId: objectId(),
    submittedByUserId: objectId(),
    leaveTypeId: objectId(),
    leavePolicyId: objectId(),
    startDate: new Date('2026-12-01T00:00:00.000Z'),
    endDate: new Date('2026-12-02T00:00:00.000Z'),
    isHalfDay: true,
    halfDayDate: new Date('2026-12-02T00:00:00.000Z'),
    halfDaySession: 'second_half',
    reason: 'Personal appointment',
    totalCalendarDays: 2,
    excludedWeekendDays: 0,
    excludedHolidayDays: 0,
    requestedHalfDayUnits: 3,
  });

  await assert.doesNotReject(leave.validate());
});

test('leave submissions default to an immutable India timezone', () => {
  const leave = new Leave();

  assert.equal(leave.submittedTimezone, 'Asia/Kolkata');
  assert.equal(Leave.schema.path('submittedTimezone').options.immutable, true);
});

test('rejected approval requires a reason and decision audit fields', async () => {
  const approval = new LeaveApproval({
    organizationId: objectId(),
    leaveId: objectId(),
    sequence: 1,
    approverType: 'role',
    roleKey: 'hr-admin',
    status: 'rejected',
    decidedByUserId: objectId(),
    decidedAt: new Date(),
  });

  await assert.rejects(approval.validate(), (error) => {
    assert.ok(error.errors.decisionReason);
    return true;
  });
});

test('balance availability is derived from its transactional summary fields', () => {
  const balance = new LeaveBalance({
    openingHalfDayUnits: 20,
    carriedForwardHalfDayUnits: 4,
    accruedHalfDayUnits: 10,
    pendingHalfDayUnits: 2,
    usedHalfDayUnits: 6,
    adjustmentHalfDayUnits: -1,
    expiredHalfDayUnits: 3,
  });

  assert.equal(balance.availableHalfDayUnits, 22);
});
