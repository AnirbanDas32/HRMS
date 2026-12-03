import mongoose from 'mongoose';
import {
  adjustLeaveBalance,
  cancelLeaveRequest,
  createHoliday,
  createLeavePolicy,
  createLeaveRequest,
  createLeaveType,
  decideLeaveApproval,
  listApprovalQueue,
  listHolidays,
  listLeaveBalances,
  listLeavePolicies,
  listLeaveRequests,
  listLeaveTypes,
  setHolidayStatus,
  setLeavePolicyStatus,
  setLeaveTypeStatus,
} from '../services/leaveService.js';
import { httpError } from '../utils/httpError.js';

function assertObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) {
    throw httpError(400, `${label} is invalid`);
  }
}

export async function listLeaveTypesController(request, response) {
  const leaveTypes = await listLeaveTypes(request.auth, {
    includeInactive: request.query.includeInactive === 'true',
  });
  response.status(200).json({ success: true, data: { leaveTypes } });
}

export async function createLeaveTypeController(request, response) {
  const leaveType = await createLeaveType(request.auth.organizationId, request.validatedBody);
  response.status(201).json({ success: true, data: { leaveType } });
}

export async function setLeaveTypeStatusController(request, response) {
  assertObjectId(request.params.leaveTypeId, 'Leave type ID');
  const leaveType = await setLeaveTypeStatus(
    request.auth.organizationId,
    request.params.leaveTypeId,
    request.validatedBody.status,
  );
  response.status(200).json({ success: true, data: { leaveType } });
}

export async function listLeavePoliciesController(request, response) {
  const policies = await listLeavePolicies(request.auth.organizationId);
  response.status(200).json({ success: true, data: { policies } });
}

export async function createLeavePolicyController(request, response) {
  const policy = await createLeavePolicy(request.auth.organizationId, request.validatedBody);
  response.status(201).json({ success: true, data: { policy } });
}

export async function setLeavePolicyStatusController(request, response) {
  assertObjectId(request.params.policyId, 'Leave policy ID');
  const policy = await setLeavePolicyStatus(
    request.auth.organizationId,
    request.params.policyId,
    request.validatedBody.status,
  );
  response.status(200).json({ success: true, data: { policy } });
}

export async function listHolidaysController(request, response) {
  const holidays = await listHolidays(request.auth.organizationId, request.validatedQuery);
  response.status(200).json({ success: true, data: { holidays } });
}

export async function createHolidayController(request, response) {
  const holiday = await createHoliday(request.auth.organizationId, request.validatedBody);
  response.status(201).json({ success: true, data: { holiday } });
}

export async function setHolidayStatusController(request, response) {
  assertObjectId(request.params.holidayId, 'Holiday ID');
  const holiday = await setHolidayStatus(
    request.auth.organizationId,
    request.params.holidayId,
    request.validatedBody.status,
  );
  response.status(200).json({ success: true, data: { holiday } });
}

export async function listLeaveRequestsController(request, response) {
  const requests = await listLeaveRequests(request.auth, request.validatedQuery);
  response.status(200).json({ success: true, data: { requests } });
}

export async function createLeaveRequestController(request, response) {
  const leave = await createLeaveRequest(request.auth, request.validatedBody);
  response.status(201).json({ success: true, data: { leave } });
}

export async function cancelLeaveRequestController(request, response) {
  assertObjectId(request.params.leaveId, 'Leave request ID');
  const leave = await cancelLeaveRequest(request.auth, request.params.leaveId);
  response.status(200).json({ success: true, data: { leave } });
}

export async function listApprovalQueueController(request, response) {
  const approvals = await listApprovalQueue(request.auth);
  response.status(200).json({ success: true, data: { approvals } });
}

export async function decideLeaveApprovalController(request, response) {
  assertObjectId(request.params.approvalId, 'Leave approval ID');
  const leave = await decideLeaveApproval(
    request.auth,
    request.params.approvalId,
    request.validatedBody,
  );
  response.status(200).json({ success: true, data: { leave } });
}

export async function listLeaveBalancesController(request, response) {
  const balances = await listLeaveBalances(
    request.auth,
    request.validatedQuery.employeeId,
  );
  response.status(200).json({ success: true, data: { balances } });
}

export async function adjustLeaveBalanceController(request, response) {
  const balance = await adjustLeaveBalance(request.auth, request.validatedBody);
  response.status(201).json({ success: true, data: { balance } });
}
