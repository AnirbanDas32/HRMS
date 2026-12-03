import { apiRequest } from '../../../services/apiClient.js'

function request(path, accessToken, options = {}) {
  return apiRequest(path, { ...options, accessToken })
}

export async function getLeaveTypes(accessToken, includeInactive = false) {
  const query = includeInactive ? '?includeInactive=true' : ''
  return (await request(`/leave/types${query}`, accessToken)).leaveTypes
}

export async function createLeaveType(accessToken, leaveType) {
  return (await request('/leave/types', accessToken, {
    method: 'POST',
    body: leaveType,
  })).leaveType
}

export async function setLeaveTypeStatus(accessToken, leaveTypeId, status) {
  return (await request(`/leave/types/${leaveTypeId}/status`, accessToken, {
    method: 'PATCH',
    body: { status },
  })).leaveType
}

export async function getLeavePolicies(accessToken) {
  return (await request('/leave/policies', accessToken)).policies
}

export async function createLeavePolicy(accessToken, policy) {
  return (await request('/leave/policies', accessToken, {
    method: 'POST',
    body: policy,
  })).policy
}

export async function setLeavePolicyStatus(accessToken, policyId, status) {
  return (await request(`/leave/policies/${policyId}/status`, accessToken, {
    method: 'PATCH',
    body: { status },
  })).policy
}

export async function getLeaveHolidays(accessToken, from, to) {
  const query = new URLSearchParams({ from, to })
  return (await request(`/leave/holidays?${query}`, accessToken)).holidays
}

export async function createLeaveHoliday(accessToken, holiday) {
  return (await request('/leave/holidays', accessToken, {
    method: 'POST',
    body: holiday,
  })).holiday
}

export async function setLeaveHolidayStatus(accessToken, holidayId, status) {
  return (await request(`/leave/holidays/${holidayId}/status`, accessToken, {
    method: 'PATCH',
    body: { status },
  })).holiday
}

export async function getLeaveRequests(accessToken, { status, employeeId } = {}) {
  const query = new URLSearchParams()
  if (status) query.set('status', status)
  if (employeeId) query.set('employeeId', employeeId)
  const suffix = query.size ? `?${query}` : ''
  return (await request(`/leave/requests${suffix}`, accessToken)).requests
}

export async function submitLeaveRequest(accessToken, leaveRequest) {
  return (await request('/leave/requests', accessToken, {
    method: 'POST',
    body: leaveRequest,
  })).leave
}

export async function cancelLeaveRequest(accessToken, leaveId) {
  return (await request(`/leave/requests/${leaveId}/cancel`, accessToken, {
    method: 'POST',
  })).leave
}

export async function getLeaveApprovals(accessToken) {
  return (await request('/leave/approvals', accessToken)).approvals
}

export async function decideLeaveApproval(accessToken, approvalId, decision, reason) {
  return (await request(`/leave/approvals/${approvalId}/decision`, accessToken, {
    method: 'POST',
    body: { decision, ...(reason ? { reason } : {}) },
  })).leave
}

export async function getLeaveBalances(accessToken, employeeId) {
  const query = employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : ''
  return (await request(`/leave/balances${query}`, accessToken)).balances
}

export async function adjustLeaveBalance(accessToken, adjustment) {
  return (await request('/leave/balances/adjustments', accessToken, {
    method: 'POST',
    body: adjustment,
  })).balance
}

export async function getEmployees(accessToken) {
  return (await request('/employees?limit=100', accessToken)).employees
}
