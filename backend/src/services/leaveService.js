import mongoose from 'mongoose';
import {
  Branch,
  Department,
  Employee,
  EmployeeGroup,
  Holiday,
  Leave,
  LeaveApproval,
  LeaveBalance,
  LeaveBalanceTransaction,
  LeavePolicy,
  LeaveType,
  Role,
  User,
} from '../models/index.js';
import { httpError } from '../utils/httpError.js';
import {
  calculateAccruedHalfDayUnits,
  calculateLeaveUnits,
  dateOnlyString,
  getFinancialYearRange,
  indiaToday,
  parseDateOnly,
  selectApplicablePolicy,
  utcToday,
} from './leaveRules.js';

const administratorRoles = new Set(['organization-admin', 'super-admin', 'hr-admin']);

function isAdministrator(roleKey) {
  return administratorRoles.has(roleKey);
}

function asId(value) {
  return value?.toString();
}

async function withTransaction(work) {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function linkUserToEmployee(user, employee, session) {
  if (user.employeeId) {
    if (asId(user.employeeId) !== asId(employee._id)) {
      throw httpError(409, 'Your account is linked to a different employee record');
    }
    return;
  }

  const existingLink = await User.exists({
    organizationId: user.organizationId,
    employeeId: employee._id,
    _id: { $ne: user._id },
  }).session(session);
  if (existingLink) {
    throw httpError(409, 'This employee record is already linked to another account');
  }

  try {
    const result = await User.updateOne({
      _id: user._id,
      organizationId: user.organizationId,
      $or: [{ employeeId: { $exists: false } }, { employeeId: null }],
    }, {
      $set: { employeeId: employee._id },
    }, { session });
    if (result.modifiedCount !== 1) {
      const currentUser = await User.findOne({
        _id: user._id,
        organizationId: user.organizationId,
      }).session(session);
      if (asId(currentUser?.employeeId) !== asId(employee._id)) {
        throw httpError(409, 'Your account could not be linked to the employee record');
      }
    }
    user.employeeId = employee._id;
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, 'This employee record is already linked to another account');
    }
    throw error;
  }
}

async function getUserForEmployee(organizationId, employee, session) {
  let user = await User.findOne({
    organizationId,
    status: 'active',
    employeeId: employee._id,
  }).session(session);
  if (!user) {
    user = await User.findOne({
      organizationId,
      status: 'active',
      email: employee.workEmail,
    }).session(session);
  }
  if (!user || (user.employeeId && asId(user.employeeId) !== asId(employee._id))) {
    throw httpError(409, `No active account is linked to approver ${employee.workEmail}`);
  }
  await linkUserToEmployee(user, employee, session);
  return user;
}

async function getEmployeeForUser(auth, session, { required = true } = {}) {
  const user = await User.findOne({
    _id: auth.userId,
    organizationId: auth.organizationId,
    status: 'active',
  }).session(session);
  if (!user) {
    throw httpError(401, 'Authentication is required');
  }

  let employee = user.employeeId
    ? await Employee.findOne({
      _id: user.employeeId,
      organizationId: auth.organizationId,
    }).session(session)
    : null;

  if (!employee) {
    employee = await Employee.findOne({
      organizationId: auth.organizationId,
      workEmail: user.email,
      employmentStatus: { $ne: 'terminated' },
    }).session(session);
  }

  if (!employee) {
    if (required) {
      throw httpError(409, 'Your account is not linked to an employee record');
    }
    return null;
  }
  if (employee.employmentStatus === 'terminated') {
    throw httpError(403, 'Terminated employees cannot use leave management');
  }
  await linkUserToEmployee(user, employee, session);
  return employee;
}

async function getPolicyForEmployee(organizationId, employee, leaveTypeId, date, session) {
  const policies = await LeavePolicy.find({
    organizationId,
    leaveTypeId,
    status: 'active',
    effectiveFrom: { $lte: date },
    $or: [{ effectiveTo: null }, { effectiveTo: { $gte: date } }],
  }).session(session);
  const policy = selectApplicablePolicy(policies, employee);
  if (!policy) {
    throw httpError(409, 'No active leave policy applies to this employee and date');
  }
  return policy;
}

async function getHolidayDates(organizationId, employee, startDate, endDate, session) {
  const holidays = await Holiday.find({
    organizationId,
    status: 'active',
    type: { $ne: 'optional' },
    date: { $gte: startDate, $lte: endDate },
  }).select('date scope branchId departmentId').session(session).lean();

  return new Set(holidays
    .filter((holiday) => (
      holiday.scope === 'organization'
      || (holiday.scope === 'branch'
        && asId(holiday.branchId) === asId(employee.branchId))
      || (holiday.scope === 'department'
        && asId(holiday.departmentId) === asId(employee.departmentId))
    ))
    .map((holiday) => dateOnlyString(holiday.date)));
}

async function createBalanceTransaction(fields, session) {
  await LeaveBalanceTransaction.create([fields], { session });
}

function availableUnits(balance) {
  return balance.openingHalfDayUnits
    + balance.carriedForwardHalfDayUnits
    + balance.accruedHalfDayUnits
    + balance.adjustmentHalfDayUnits
    - balance.pendingHalfDayUnits
    - balance.usedHalfDayUnits
    - balance.expiredHalfDayUnits;
}

function carryForwardExpirationDate(financialYearStart, months) {
  if (!months) return undefined;
  return new Date(Date.UTC(
    financialYearStart.getUTCFullYear(),
    financialYearStart.getUTCMonth() + months,
    1,
  ));
}

async function expireCarryForward(balance, organizationId, asOfDate, session) {
  if (!balance.carriedForwardExpiresAt || asOfDate < balance.carriedForwardExpiresAt) return;
  const expiringUnits = Math.max(
    0,
    balance.carriedForwardHalfDayUnits
      - balance.usedHalfDayUnits
      - balance.pendingHalfDayUnits
      - balance.expiredHalfDayUnits,
  );
  if (expiringUnits === 0) return;

  await LeaveBalance.updateOne({
    _id: balance._id,
    organizationId,
  }, {
    $inc: { expiredHalfDayUnits: expiringUnits },
  }, { session });
  await createBalanceTransaction({
    organizationId,
    balanceId: balance._id,
    employeeId: balance.employeeId,
    leaveTypeId: balance.leaveTypeId,
    transactionType: 'expiry',
    balanceBucket: 'expired',
    amountHalfDayUnits: expiringUnits,
    referenceType: 'financial_year',
    referenceId: balance._id,
    idempotencyKey: `carry-forward-expiry:${balance._id}:${dateOnlyString(balance.carriedForwardExpiresAt)}`,
    note: 'Unused carried-forward balance expired under policy',
  }, session);
  balance.expiredHalfDayUnits += expiringUnits;
}

async function ensureBalance(organizationId, employee, leaveType, policy, asOfDate, session) {
  const { start, end } = getFinancialYearRange(asOfDate, policy.financialYearStartMonth);
  const query = {
    organizationId,
    employeeId: employee._id,
    leaveTypeId: leaveType._id,
    financialYearStart: start,
  };
  let balance = await LeaveBalance.findOne(query).session(session);
  if (!balance) {
    const previousStart = new Date(Date.UTC(
      start.getUTCFullYear() - 1,
      policy.financialYearStartMonth - 1,
      1,
    ));
    const previousBalance = await LeaveBalance.findOne({
      organizationId,
      employeeId: employee._id,
      leaveTypeId: leaveType._id,
      financialYearStart: previousStart,
    }).session(session);
    const carriedForwardUnits = policy.carryForwardAllowed && previousBalance
      ? Math.min(
        Math.max(0, availableUnits(previousBalance)),
        policy.carryForwardLimitHalfDayUnits,
      )
      : 0;
    const expiresAt = carriedForwardUnits > 0
      ? carryForwardExpirationDate(start, policy.carryForwardExpiresAfterMonths)
      : undefined;
    const [createdBalance] = await LeaveBalance.create([{
      ...query,
      financialYearEnd: end,
      carriedForwardHalfDayUnits: carriedForwardUnits,
      ...(expiresAt ? { carriedForwardExpiresAt: expiresAt } : {}),
    }], { session });
    balance = createdBalance;

    if (previousBalance) {
      previousBalance.isClosed = true;
      if (carriedForwardUnits > 0) {
        previousBalance.adjustmentHalfDayUnits -= carriedForwardUnits;
        await previousBalance.save({ session });
        await createBalanceTransaction({
          organizationId,
          balanceId: previousBalance._id,
          employeeId: employee._id,
          leaveTypeId: leaveType._id,
          transactionType: 'carry_forward',
          balanceBucket: 'adjustment',
          amountHalfDayUnits: -carriedForwardUnits,
          referenceType: 'financial_year',
          referenceId: balance._id,
          idempotencyKey: `carry-forward-out:${policy._id}:${employee._id}:${dateOnlyString(start)}`,
          note: 'Unused balance transferred to the new financial year',
        }, session);
        await createBalanceTransaction({
          organizationId,
          balanceId: balance._id,
          employeeId: employee._id,
          leaveTypeId: leaveType._id,
          transactionType: 'carry_forward',
          balanceBucket: 'carried_forward',
          amountHalfDayUnits: carriedForwardUnits,
          referenceType: 'financial_year',
          referenceId: previousBalance._id,
          idempotencyKey: `carry-forward-in:${policy._id}:${employee._id}:${dateOnlyString(start)}`,
          note: 'Unused balance carried forward under policy',
        }, session);
        balance.carriedForwardHalfDayUnits = carriedForwardUnits;
      } else {
        await previousBalance.save({ session });
      }
    }
  }

  const targetAccrual = calculateAccruedHalfDayUnits(policy, start, asOfDate);
  if (targetAccrual > balance.accruedHalfDayUnits) {
    const amount = targetAccrual - balance.accruedHalfDayUnits;
    const key = `accrual:${policy._id}:${employee._id}:${dateOnlyString(start)}:${targetAccrual}`;
    const existingTransaction = await LeaveBalanceTransaction.exists({
      organizationId,
      idempotencyKey: key,
    }).session(session);
    if (!existingTransaction) {
      await LeaveBalance.updateOne({ _id: balance._id, organizationId }, {
        $inc: { accruedHalfDayUnits: amount },
      }, { session });
      await createBalanceTransaction({
        organizationId,
        balanceId: balance._id,
        employeeId: employee._id,
        leaveTypeId: leaveType._id,
        transactionType: 'accrual',
        balanceBucket: 'accrued',
        amountHalfDayUnits: amount,
        referenceType: 'policy',
        referenceId: policy._id,
        idempotencyKey: key,
        note: `Policy accrual through ${dateOnlyString(asOfDate)}`,
      }, session);
      balance.accruedHalfDayUnits += amount;
    }
  }
  await expireCarryForward(balance, organizationId, asOfDate, session);
  return balance;
}

async function buildApprovalRecords(organizationId, leave, employee, policy, session) {
  const steps = [...policy.approvalSteps].sort((first, second) => first.sequence - second.sequence);
  const records = [];
  for (const step of steps) {
    const record = {
      organizationId,
      leaveId: leave._id,
      sequence: step.sequence,
      required: step.required,
      approverType: step.approverType,
      status: 'pending',
    };

    if (step.approverType === 'manager') {
      if (!employee.managerId) {
        throw httpError(409, 'A manager approver is required, but no manager is assigned');
      }
      const manager = await Employee.findOne({
        _id: employee.managerId,
        organizationId,
        employmentStatus: { $ne: 'terminated' },
      }).session(session);
      if (!manager) {
        throw httpError(409, 'The assigned manager is not an active employee in this organization');
      }
      const managerUser = await getUserForEmployee(organizationId, manager, session);
      record.approverEmployeeId = manager._id;
      record.approverUserId = managerUser._id;
    } else if (step.approverType === 'role') {
      const role = await Role.findOne({
        organizationId,
        key: step.roleKey,
      }).select('_id').session(session);
      if (!role) {
        throw httpError(409, `The configured approver role "${step.roleKey}" no longer exists`);
      }
      record.roleKey = step.roleKey;
    } else {
      const userExists = await User.exists({
        _id: step.approverUserId,
        organizationId,
        status: 'active',
      }).session(session);
      if (!userExists) {
        throw httpError(409, 'A configured leave approver is no longer active');
      }
      record.approverUserId = step.approverUserId;
    }
    records.push(record);
  }

  return LeaveApproval.create(records, { session });
}

function approvalIsActionable(approval, approvals) {
  if (approval.status !== 'pending') return false;
  if (!approval.required) return true;
  return !approvals.some((previous) => (
    previous.required
    && previous.sequence < approval.sequence
    && previous.status === 'pending'
  ));
}

function canDecideApproval(approval, auth, employee) {
  if (isAdministrator(auth.roleKey)) return true;
  if (approval.approverUserId && asId(approval.approverUserId) === asId(auth.userId)) return true;
  if (approval.approverType === 'role' && approval.roleKey === auth.roleKey) return true;
  return approval.approverType === 'manager'
    && approval.approverEmployeeId
    && employee
    && asId(approval.approverEmployeeId) === asId(employee._id);
}

function formatEmployee(employee) {
  if (!employee) return null;
  return {
    id: asId(employee._id),
    employeeNumber: employee.employeeNumber,
    displayName: `${employee.firstName} ${employee.lastName}`,
    department: employee.department,
    jobTitle: employee.jobTitle,
  };
}

function formatLeave(leave, employee, leaveType, approvals, auth, viewerEmployee) {
  const actionable = approvals
    .filter((approval) => (
      approvalIsActionable(approval, approvals)
      && canDecideApproval(approval, auth, viewerEmployee)
    ))
    .sort((first, second) => first.sequence - second.sequence)[0];
  const isOwner = asId(leave.employeeId) === asId(viewerEmployee?._id);
  const isFuture = leave.startDate > indiaToday();

  return {
    id: asId(leave._id),
    employee: formatEmployee(employee),
    leaveType: leaveType ? {
      id: asId(leaveType._id),
      code: leaveType.code,
      name: leaveType.name,
      classification: leaveType.classification,
    } : null,
    startDate: dateOnlyString(leave.startDate),
    endDate: dateOnlyString(leave.endDate),
    isHalfDay: leave.isHalfDay,
    halfDayDate: leave.halfDayDate ? dateOnlyString(leave.halfDayDate) : null,
    halfDaySession: leave.halfDaySession ?? null,
    reason: leave.reason,
    totalCalendarDays: leave.totalCalendarDays,
    excludedWeekendDays: leave.excludedWeekendDays,
    excludedHolidayDays: leave.excludedHolidayDays,
    requestedHalfDayUnits: leave.requestedHalfDayUnits,
    requestedDays: leave.requestedHalfDayUnits / 2,
    status: leave.status,
    submittedAt: leave.submittedAt,
    submittedTimezone: leave.submittedTimezone,
    closedAt: leave.closedAt ?? null,
    canCancel: (isOwner || isAdministrator(auth.roleKey))
      && ['pending', 'approved'].includes(leave.status)
      && isFuture,
    cancelActionLabel: isOwner ? 'Withdraw' : 'Cancel',
    canDecide: Boolean(actionable),
    approvalId: actionable ? asId(actionable._id) : null,
    approvalSequence: actionable?.sequence ?? null,
    approvals: approvals.map((approval) => ({
      sequence: approval.sequence,
      status: approval.status,
      required: approval.required,
      approverType: approval.approverType,
      decisionReason: approval.decisionReason ?? null,
      decidedAt: approval.decidedAt ?? null,
    })),
  };
}

async function loadLeavePresentation(leaves, auth, viewerEmployee, session) {
  if (leaves.length === 0) return [];
  const employeeIds = [...new Set(leaves.map((leave) => asId(leave.employeeId)))];
  const typeIds = [...new Set(leaves.map((leave) => asId(leave.leaveTypeId)))];
  const leaveIds = leaves.map((leave) => leave._id);
  const [employees, leaveTypes, approvals] = await Promise.all([
    Employee.find({
      organizationId: auth.organizationId,
      _id: { $in: employeeIds },
    }).select('employeeNumber firstName lastName department jobTitle').session(session).lean(),
    LeaveType.find({
      organizationId: auth.organizationId,
      _id: { $in: typeIds },
    }).select('code name classification').session(session).lean(),
    LeaveApproval.find({
      organizationId: auth.organizationId,
      leaveId: { $in: leaveIds },
    }).sort({ sequence: 1 }).session(session).lean(),
  ]);
  const employeesById = new Map(employees.map((employee) => [asId(employee._id), employee]));
  const typesById = new Map(leaveTypes.map((leaveType) => [asId(leaveType._id), leaveType]));
  const approvalsByLeave = new Map();
  for (const approval of approvals) {
    const key = asId(approval.leaveId);
    approvalsByLeave.set(key, [...(approvalsByLeave.get(key) ?? []), approval]);
  }

  return leaves.map((leave) => formatLeave(
    leave,
    employeesById.get(asId(leave.employeeId)),
    typesById.get(asId(leave.leaveTypeId)),
    approvalsByLeave.get(asId(leave._id)) ?? [],
    auth,
    viewerEmployee,
  ));
}

async function resolveRequestEmployee(auth, session) {
  return getEmployeeForUser(auth, session);
}

export async function listLeaveTypes(auth, { includeInactive = false } = {}) {
  const filter = { organizationId: auth.organizationId };
  if (!includeInactive || !isAdministrator(auth.roleKey)) filter.status = 'active';
  const leaveTypes = await LeaveType.find(filter)
    .select('code name description classification status isSystem')
    .sort({ name: 1, _id: 1 })
    .lean();
  return leaveTypes.map((leaveType) => ({
    id: asId(leaveType._id),
    code: leaveType.code,
    name: leaveType.name,
    description: leaveType.description ?? '',
    classification: leaveType.classification,
    status: leaveType.status,
    isSystem: leaveType.isSystem,
  }));
}

export async function createLeaveType(organizationId, data) {
  try {
    const leaveType = await LeaveType.create({
      organizationId,
      ...data,
      code: data.code.toUpperCase(),
    });
    return {
      id: asId(leaveType._id),
      code: leaveType.code,
      name: leaveType.name,
      description: leaveType.description ?? '',
      classification: leaveType.classification,
      status: leaveType.status,
      isSystem: leaveType.isSystem,
    };
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, 'A leave type with this code already exists');
    }
    throw error;
  }
}

export async function setLeaveTypeStatus(organizationId, leaveTypeId, status) {
  const leaveType = await LeaveType.findOneAndUpdate({
    _id: leaveTypeId,
    organizationId,
    isSystem: false,
  }, {
    $set: { status },
  }, {
    returnDocument: 'after',
    runValidators: true,
  }).select('code name description classification status isSystem');
  if (!leaveType) throw httpError(404, 'Leave type not found or cannot be changed');
  return {
    id: asId(leaveType._id),
    code: leaveType.code,
    name: leaveType.name,
    description: leaveType.description ?? '',
    classification: leaveType.classification,
    status: leaveType.status,
    isSystem: leaveType.isSystem,
  };
}

export async function listLeavePolicies(organizationId) {
  const policies = await LeavePolicy.find({ organizationId })
    .sort({ effectiveFrom: -1, name: 1 })
    .lean();
  const leaveTypes = await LeaveType.find({
    organizationId,
    _id: { $in: policies.map((policy) => policy.leaveTypeId) },
  }).select('name code').lean();
  const typesById = new Map(leaveTypes.map((type) => [asId(type._id), type]));

  return policies.map((policy) => ({
    id: asId(policy._id),
    leaveTypeId: asId(policy.leaveTypeId),
    leaveType: typesById.get(asId(policy.leaveTypeId))?.name ?? 'Unknown leave type',
    name: policy.name,
    scope: policy.scope,
    branchId: asId(policy.branchId),
    departmentId: asId(policy.departmentId),
    employeeGroupId: asId(policy.employeeGroupId),
    effectiveFrom: dateOnlyString(policy.effectiveFrom),
    effectiveTo: policy.effectiveTo ? dateOnlyString(policy.effectiveTo) : null,
    financialYearStartMonth: policy.financialYearStartMonth,
    annualAllocationHalfDayUnits: policy.annualAllocationHalfDayUnits,
    accrualFrequency: policy.accrualFrequency,
    maximumConsecutiveHalfDayUnits: policy.maximumConsecutiveHalfDayUnits ?? null,
    minimumNoticeCalendarDays: policy.minimumNoticeCalendarDays,
    minimumServiceDays: policy.minimumServiceDays,
    allowPastDateApplications: policy.allowPastDateApplications,
    allowHalfDays: policy.allowHalfDays,
    allowNegativeBalance: policy.allowNegativeBalance,
    carryForwardAllowed: policy.carryForwardAllowed,
    carryForwardLimitHalfDayUnits: policy.carryForwardLimitHalfDayUnits,
    carryForwardExpiresAfterMonths: policy.carryForwardExpiresAfterMonths ?? null,
    encashmentEligible: policy.encashmentEligible,
    approvalSteps: policy.approvalSteps.map((step) => ({
      sequence: step.sequence,
      approverType: step.approverType,
      roleKey: step.roleKey ?? null,
      approverUserId: asId(step.approverUserId),
      required: step.required,
    })),
    status: policy.status,
  }));
}

async function validatePolicyReferences(organizationId, data) {
  const leaveType = await LeaveType.exists({
    _id: data.leaveTypeId,
    organizationId,
    status: 'active',
  });
  if (!leaveType) throw httpError(400, 'An active leave type is required for a policy');

  const scopeModel = {
    branch: Branch,
    department: Department,
    employee_group: EmployeeGroup,
  }[data.scope];
  const scopeId = data.branchId ?? data.departmentId ?? data.employeeGroupId;
  if (scopeModel && !await scopeModel.exists({
    _id: scopeId,
    organizationId,
    status: 'active',
  })) {
    throw httpError(400, 'The selected policy scope is not active in this organization');
  }

  for (const step of data.approvalSteps) {
    if (step.approverType === 'role' && !await Role.exists({
      organizationId,
      key: step.roleKey,
    })) {
      throw httpError(400, `The approval role "${step.roleKey}" does not exist`);
    }
    if (step.approverType === 'user' && !await User.exists({
      _id: step.approverUserId,
      organizationId,
      status: 'active',
    })) {
      throw httpError(400, 'The selected approval user is not active in this organization');
    }
  }
}

export async function createLeavePolicy(organizationId, data) {
  await validatePolicyReferences(organizationId, data);
  try {
    const policy = await LeavePolicy.create({
      organizationId,
      ...data,
      effectiveFrom: parseDateOnly(data.effectiveFrom),
      effectiveTo: data.effectiveTo ? parseDateOnly(data.effectiveTo) : undefined,
    });
    return (await listLeavePolicies(organizationId))
      .find((item) => item.id === asId(policy._id));
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, 'A policy already exists for this type, scope, and effective date');
    }
    throw error;
  }
}

export async function setLeavePolicyStatus(organizationId, policyId, status) {
  const policy = await LeavePolicy.findOneAndUpdate({
    _id: policyId,
    organizationId,
  }, {
    $set: { status },
  }, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!policy) throw httpError(404, 'Leave policy not found');
  return (await listLeavePolicies(organizationId))
    .find((item) => item.id === asId(policy._id));
}

export async function listHolidays(organizationId, { from, to }) {
  const filter = { organizationId };
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = parseDateOnly(from);
    if (to) filter.date.$lte = parseDateOnly(to);
  }
  const holidays = await Holiday.find(filter)
    .sort({ date: 1, name: 1 })
    .lean();
  return holidays.map((holiday) => ({
    id: asId(holiday._id),
    name: holiday.name,
    date: dateOnlyString(holiday.date),
    description: holiday.description ?? '',
    type: holiday.type,
    scope: holiday.scope,
    branchId: asId(holiday.branchId),
    departmentId: asId(holiday.departmentId),
    status: holiday.status,
  }));
}

export async function createHoliday(organizationId, data) {
  const scopeModel = {
    branch: Branch,
    department: Department,
  }[data.scope];
  const scopeId = data.branchId ?? data.departmentId;
  if (scopeModel && !await scopeModel.exists({
    _id: scopeId,
    organizationId,
    status: 'active',
  })) {
    throw httpError(400, 'The selected holiday scope is not active in this organization');
  }

  try {
    const holiday = await Holiday.create({
      organizationId,
      ...data,
      date: parseDateOnly(data.date),
    });
    return {
      id: asId(holiday._id),
      name: holiday.name,
      date: dateOnlyString(holiday.date),
      description: holiday.description ?? '',
      type: holiday.type,
      scope: holiday.scope,
      branchId: asId(holiday.branchId),
      departmentId: asId(holiday.departmentId),
      status: holiday.status,
    };
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, 'A holiday already exists for this date and scope');
    }
    throw error;
  }
}

export async function setHolidayStatus(organizationId, holidayId, status) {
  const holiday = await Holiday.findOneAndUpdate({
    _id: holidayId,
    organizationId,
  }, {
    $set: { status },
  }, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!holiday) throw httpError(404, 'Holiday not found');
  return {
    id: asId(holiday._id),
    name: holiday.name,
    date: dateOnlyString(holiday.date),
    description: holiday.description ?? '',
    type: holiday.type,
    scope: holiday.scope,
    branchId: asId(holiday.branchId),
    departmentId: asId(holiday.departmentId),
    status: holiday.status,
  };
}

export async function listLeaveRequests(auth, { status, employeeId } = {}) {
  return withTransaction(async (session) => {
    const viewerEmployee = await getEmployeeForUser(auth, session, {
      required: !isAdministrator(auth.roleKey) || Boolean(employeeId),
    });
    if (employeeId && !isAdministrator(auth.roleKey)) {
      throw httpError(403, 'You cannot view another employee’s leave requests');
    }

    const filter = { organizationId: auth.organizationId };
    if (status) filter.status = status;
    if (employeeId) {
      filter.employeeId = employeeId;
    } else if (!isAdministrator(auth.roleKey)) {
      filter.employeeId = viewerEmployee._id;
    }

    const leaves = await Leave.find(filter)
      .sort({ submittedAt: -1, _id: -1 })
      .limit(200)
      .session(session)
      .lean();
    return loadLeavePresentation(leaves, auth, viewerEmployee, session);
  });
}

export async function listApprovalQueue(auth) {
  return withTransaction(async (session) => {
    const viewerEmployee = await getEmployeeForUser(auth, session, { required: false });
    const pendingLeaves = await Leave.find({
      organizationId: auth.organizationId,
      status: 'pending',
    }).sort({ submittedAt: 1, _id: 1 }).session(session).lean();
    if (pendingLeaves.length === 0) return [];

    const rows = await loadLeavePresentation(pendingLeaves, auth, viewerEmployee, session);
    return rows.filter((row) => row.canDecide);
  });
}

export async function createLeaveRequest(auth, data) {
  const startDate = parseDateOnly(data.startDate);
  const endDate = parseDateOnly(data.endDate);
  const halfDayDate = data.halfDayDate ? parseDateOnly(data.halfDayDate) : null;
  const currentDate = indiaToday();
  if (endDate < startDate) throw httpError(400, 'The end date must be on or after the start date');
  if (endDate - startDate > 366 * 24 * 60 * 60 * 1000) {
    throw httpError(400, 'A leave request cannot span more than 367 calendar dates');
  }

  try {
    return await withTransaction(async (session) => {
      const employee = await resolveRequestEmployee(auth, session);
      if (data.isHalfDay) {
        const tomorrow = new Date(currentDate.getTime() + 24 * 60 * 60 * 1000);
        if (startDate < currentDate || endDate > tomorrow) {
          throw httpError(400, 'Half-day requests must be for today or tomorrow');
        }
      }
      if (data.submissionKey) {
        const existing = await Leave.findOne({
          organizationId: auth.organizationId,
          employeeId: employee._id,
          submissionKey: data.submissionKey,
        }).session(session).lean();
        if (existing) {
          const records = await loadLeavePresentation([existing], auth, employee, session);
          return records[0];
        }
      }

      const leaveType = await LeaveType.findOne({
        _id: data.leaveTypeId,
        organizationId: auth.organizationId,
        status: 'active',
      }).session(session);
      if (!leaveType) throw httpError(400, 'The selected leave type is not active');

      const policy = await getPolicyForEmployee(
        auth.organizationId,
        employee,
        leaveType._id,
        startDate,
        session,
      );
      if (startDate < currentDate && !policy.allowPastDateApplications) {
        throw httpError(400, 'This leave policy does not allow past-date applications');
      }
      const noticeDays = Math.max(0, Math.floor(
        (startDate - currentDate) / (24 * 60 * 60 * 1000),
      ));
      if (!data.isHalfDay && noticeDays < policy.minimumNoticeCalendarDays) {
        throw httpError(
          400,
          `This policy requires at least ${policy.minimumNoticeCalendarDays} calendar days’ notice`,
        );
      }
      const serviceDays = Math.floor(
        (startDate - utcToday(employee.hireDate)) / (24 * 60 * 60 * 1000),
      );
      if (serviceDays < policy.minimumServiceDays) {
        throw httpError(400, 'You do not meet this policy’s minimum service requirement');
      }
      if (data.isHalfDay && !policy.allowHalfDays) {
        throw httpError(400, 'Half-day requests are not allowed by this policy');
      }

      const holidayDates = await getHolidayDates(
        auth.organizationId,
        employee,
        startDate,
        endDate,
        session,
      );
      const calculation = calculateLeaveUnits(
        startDate,
        endDate,
        holidayDates,
        halfDayDate,
      );
      if (
        policy.maximumConsecutiveHalfDayUnits
        && calculation.requestedHalfDayUnits > policy.maximumConsecutiveHalfDayUnits
      ) {
        throw httpError(400, 'This request exceeds the policy’s consecutive leave limit');
      }

      const overlap = await Leave.exists({
        organizationId: auth.organizationId,
        employeeId: employee._id,
        status: { $in: ['pending', 'approved'] },
        startDate: { $lte: endDate },
        endDate: { $gte: startDate },
      }).session(session);
      if (overlap) throw httpError(409, 'This request overlaps another pending or approved request');

      let balance;
      if (leaveType.classification === 'paid') {
        balance = await ensureBalance(
          auth.organizationId,
          employee,
          leaveType,
          policy,
          currentDate,
          session,
        );
        if (
          !policy.allowNegativeBalance
          && balance.availableHalfDayUnits < calculation.requestedHalfDayUnits
        ) {
          throw httpError(409, 'There is not enough available leave balance for these dates');
        }
      }

      const [leave] = await Leave.create([{
        organizationId: auth.organizationId,
        employeeId: employee._id,
        submittedByUserId: auth.userId,
        leaveTypeId: leaveType._id,
        leavePolicyId: policy._id,
        balanceId: balance?._id,
        submissionKey: data.submissionKey,
        startDate,
        endDate,
        isHalfDay: data.isHalfDay,
        ...(data.isHalfDay ? {
          halfDayDate,
          halfDaySession: data.halfDaySession,
        } : {}),
        reason: data.reason,
        totalCalendarDays: calculation.totalCalendarDays,
        excludedWeekendDays: calculation.excludedWeekendDays,
        excludedHolidayDays: calculation.excludedHolidayDays,
        requestedHalfDayUnits: calculation.requestedHalfDayUnits,
      }], { session });

      const approvals = await buildApprovalRecords(
        auth.organizationId,
        leave,
        employee,
        policy,
        session,
      );

      if (balance) {
        await LeaveBalance.updateOne({ _id: balance._id, organizationId: auth.organizationId }, {
          $inc: { pendingHalfDayUnits: calculation.requestedHalfDayUnits },
        }, { session });
        await createBalanceTransaction({
          organizationId: auth.organizationId,
          balanceId: balance._id,
          employeeId: employee._id,
          leaveTypeId: leaveType._id,
          transactionType: 'pending_reservation',
          balanceBucket: 'pending',
          amountHalfDayUnits: calculation.requestedHalfDayUnits,
          referenceType: 'leave',
          referenceId: leave._id,
          idempotencyKey: `leave:${leave._id}:pending-reservation`,
          createdByUserId: auth.userId,
          note: 'Leave request submitted',
        }, session);
      }

      const approvalDocs = approvals.map((approval) => approval.toObject());
      return formatLeave(
        leave,
        employee,
        leaveType,
        approvalDocs,
        auth,
        employee,
      );
    });
  } catch (error) {
    if (error.code === 11000 && data.submissionKey) {
      const user = await User.findOne({
        _id: auth.userId,
        organizationId: auth.organizationId,
      }).select('employeeId email').lean();
      const employee = user?.employeeId
        ? await Employee.findOne({
          _id: user.employeeId,
          organizationId: auth.organizationId,
        }).select('_id').lean()
        : await Employee.findOne({
          organizationId: auth.organizationId,
          workEmail: user?.email ?? auth.email,
        }).select('_id').lean();
      const existing = employee && await Leave.findOne({
        organizationId: auth.organizationId,
        employeeId: employee._id,
        submissionKey: data.submissionKey,
      }).lean();
      if (existing) {
        const records = await loadLeavePresentation([existing], auth, employee, null);
        return records[0];
      }
    }
    throw error;
  }
}

async function findBalanceForLeave(leave, session) {
  if (!leave.balanceId) return null;
  const balance = await LeaveBalance.findOne({
    _id: leave.balanceId,
    organizationId: leave.organizationId,
    employeeId: leave.employeeId,
    leaveTypeId: leave.leaveTypeId,
  }).session(session);
  if (!balance) throw httpError(409, 'The balance record for this leave request is unavailable');
  return balance;
}

async function releasePendingBalance(leave, auth, session, keySuffix) {
  const balance = await findBalanceForLeave(leave, session);
  if (!balance) return;
  const units = leave.requestedHalfDayUnits;
  const update = await LeaveBalance.updateOne({
    _id: balance._id,
    organizationId: leave.organizationId,
    pendingHalfDayUnits: { $gte: units },
  }, {
    $inc: { pendingHalfDayUnits: -units },
  }, { session });
  if (update.modifiedCount !== 1) {
    throw httpError(409, 'The reserved leave balance is inconsistent');
  }
  await createBalanceTransaction({
    organizationId: leave.organizationId,
    balanceId: balance._id,
    employeeId: leave.employeeId,
    leaveTypeId: leave.leaveTypeId,
    transactionType: 'pending_release',
    balanceBucket: 'pending',
    amountHalfDayUnits: -units,
    referenceType: 'leave',
    referenceId: leave._id,
    idempotencyKey: `leave:${leave._id}:pending-release:${keySuffix}`,
    createdByUserId: auth.userId,
    note: `Pending leave reservation released: ${keySuffix}`,
  }, session);
}

async function finalizeApprovedLeave(leave, auth, session) {
  const balance = await findBalanceForLeave(leave, session);
  if (balance) {
    const units = leave.requestedHalfDayUnits;
    const update = await LeaveBalance.updateOne({
      _id: balance._id,
      organizationId: leave.organizationId,
      pendingHalfDayUnits: { $gte: units },
    }, {
      $inc: {
        pendingHalfDayUnits: -units,
        usedHalfDayUnits: units,
      },
    }, { session });
    if (update.modifiedCount !== 1) {
      throw httpError(409, 'The reserved leave balance is inconsistent');
    }
    await createBalanceTransaction({
      organizationId: leave.organizationId,
      balanceId: balance._id,
      employeeId: leave.employeeId,
      leaveTypeId: leave.leaveTypeId,
      transactionType: 'pending_release',
      balanceBucket: 'pending',
      amountHalfDayUnits: -units,
      referenceType: 'leave',
      referenceId: leave._id,
      idempotencyKey: `leave:${leave._id}:pending-release:approved`,
      createdByUserId: auth.userId,
      note: 'Pending reservation converted to approved leave',
    }, session);
    await createBalanceTransaction({
      organizationId: leave.organizationId,
      balanceId: balance._id,
      employeeId: leave.employeeId,
      leaveTypeId: leave.leaveTypeId,
      transactionType: 'approval_deduction',
      balanceBucket: 'used',
      amountHalfDayUnits: units,
      referenceType: 'leave',
      referenceId: leave._id,
      idempotencyKey: `leave:${leave._id}:approval-deduction`,
      createdByUserId: auth.userId,
      note: 'Approved leave deducted from balance',
    }, session);
  }
  leave.status = 'approved';
  leave.closedAt = new Date();
  await leave.save({ session });
}

export async function decideLeaveApproval(auth, approvalId, { decision, reason }) {
  return withTransaction(async (session) => {
    const [approval, viewerEmployee] = await Promise.all([
      LeaveApproval.findOne({
        _id: approvalId,
        organizationId: auth.organizationId,
      }).session(session),
      getEmployeeForUser(auth, session, { required: false }),
    ]);
    if (!approval) throw httpError(404, 'Leave approval not found');
    const leave = await Leave.findOne({
      _id: approval.leaveId,
      organizationId: auth.organizationId,
      status: 'pending',
    }).session(session);
    if (!leave) throw httpError(409, 'This leave request is no longer awaiting approval');

    const approvals = await LeaveApproval.find({
      organizationId: auth.organizationId,
      leaveId: leave._id,
    }).sort({ sequence: 1 }).session(session);
    if (!approvalIsActionable(approval, approvals)) {
      throw httpError(409, 'This approval step is not currently actionable');
    }
    if (!canDecideApproval(approval, auth, viewerEmployee)) {
      throw httpError(403, 'You are not assigned to this approval step');
    }

    approval.status = decision;
    approval.decisionReason = reason;
    approval.decidedByUserId = auth.userId;
    approval.decidedAt = new Date();
    await approval.save({ session });

    if (decision === 'rejected') {
      leave.status = 'rejected';
      leave.closedAt = new Date();
      await leave.save({ session });
      await LeaveApproval.updateMany({
        organizationId: auth.organizationId,
        leaveId: leave._id,
        status: 'pending',
      }, {
        $set: { status: 'skipped' },
      }, { session });
      await releasePendingBalance(leave, auth, session, 'rejected');
    } else {
      const requiredApprovals = await LeaveApproval.find({
        organizationId: auth.organizationId,
        leaveId: leave._id,
        required: true,
      }).session(session);
      if (requiredApprovals.every((step) => step.status === 'approved')) {
        await LeaveApproval.updateMany({
          organizationId: auth.organizationId,
          leaveId: leave._id,
          status: 'pending',
        }, {
          $set: { status: 'skipped' },
        }, { session });
        await finalizeApprovedLeave(leave, auth, session);
      }
    }

    const updatedLeave = await Leave.findOne({
      _id: leave._id,
      organizationId: auth.organizationId,
    }).session(session).lean();
    const formatted = await loadLeavePresentation([updatedLeave], auth, viewerEmployee, session);
    return formatted[0];
  });
}

export async function cancelLeaveRequest(auth, leaveId) {
  return withTransaction(async (session) => {
    const [leave, viewerEmployee] = await Promise.all([
      Leave.findOne({
        _id: leaveId,
        organizationId: auth.organizationId,
      }).session(session),
      getEmployeeForUser(auth, session, { required: !isAdministrator(auth.roleKey) }),
    ]);
    if (!leave) throw httpError(404, 'Leave request not found');
    const isOwner = asId(leave.employeeId) === asId(viewerEmployee?._id);
    if (!isOwner && !isAdministrator(auth.roleKey)) {
      throw httpError(403, 'You cannot cancel another employee’s leave request');
    }
    if (!['pending', 'approved'].includes(leave.status)) {
      throw httpError(409, 'This leave request can no longer be cancelled');
    }
    if (leave.startDate <= indiaToday()) {
      throw httpError(409, 'Leave cannot be cancelled on or after its start date');
    }

    if (leave.status === 'pending') {
      await releasePendingBalance(leave, auth, session, 'cancelled');
    } else {
      const balance = await findBalanceForLeave(leave, session);
      if (balance) {
        const units = leave.requestedHalfDayUnits;
        const update = await LeaveBalance.updateOne({
          _id: balance._id,
          organizationId: leave.organizationId,
          usedHalfDayUnits: { $gte: units },
        }, {
          $inc: { usedHalfDayUnits: -units },
        }, { session });
        if (update.modifiedCount !== 1) {
          throw httpError(409, 'The used leave balance is inconsistent');
        }
        await createBalanceTransaction({
          organizationId: leave.organizationId,
          balanceId: balance._id,
          employeeId: leave.employeeId,
          leaveTypeId: leave.leaveTypeId,
          transactionType: 'cancellation_restoration',
          balanceBucket: 'used',
          amountHalfDayUnits: -units,
          referenceType: 'leave',
          referenceId: leave._id,
          idempotencyKey: `leave:${leave._id}:cancellation-restoration`,
          createdByUserId: auth.userId,
          note: 'Approved leave cancelled before its start date',
        }, session);
      }
    }

    leave.status = isOwner ? 'withdrawn' : 'cancelled';
    leave.closedAt = new Date();
    await leave.save({ session });
    await LeaveApproval.updateMany({
      organizationId: auth.organizationId,
      leaveId: leave._id,
      status: 'pending',
    }, {
      $set: { status: 'skipped' },
    }, { session });

    const updated = await Leave.findOne({
      _id: leave._id,
      organizationId: auth.organizationId,
    }).session(session).lean();
    const formatted = await loadLeavePresentation([updated], auth, viewerEmployee, session);
    return formatted[0];
  });
}

export async function listLeaveBalances(auth, employeeId) {
  return withTransaction(async (session) => {
    if (employeeId && !isAdministrator(auth.roleKey)) {
      throw httpError(403, 'You cannot view another employee’s leave balance');
    }
    const employee = employeeId
      ? await Employee.findOne({
        _id: employeeId,
        organizationId: auth.organizationId,
      }).session(session)
      : await getEmployeeForUser(auth, session, {
        required: !isAdministrator(auth.roleKey),
      });
    if (!employee) {
      if (!employeeId && isAdministrator(auth.roleKey)) return [];
      throw httpError(404, 'Employee not found');
    }

    const today = indiaToday();
    const policies = await LeavePolicy.find({
      organizationId: auth.organizationId,
      status: 'active',
      effectiveFrom: { $lte: today },
      $or: [{ effectiveTo: null }, { effectiveTo: { $gte: today } }],
    }).session(session);
    const typeIds = [...new Set(policies.map((policy) => asId(policy.leaveTypeId)))];
    const types = await LeaveType.find({
      organizationId: auth.organizationId,
      _id: { $in: typeIds },
      status: 'active',
    }).session(session);
    const typesById = new Map(types.map((type) => [asId(type._id), type]));
    const selectedPolicies = new Map();
    for (const policy of policies) {
      const key = asId(policy.leaveTypeId);
      const current = selectedPolicies.get(key);
      const selected = selectApplicablePolicy(
        policies.filter((candidate) => asId(candidate.leaveTypeId) === key),
        employee,
      );
      if (selected && (!current || selected._id.toString() === policy._id.toString())) {
        selectedPolicies.set(key, selected);
      }
    }

    for (const [typeId, policy] of selectedPolicies) {
      const leaveType = typesById.get(typeId);
      if (leaveType?.classification === 'paid') {
        await ensureBalance(
          auth.organizationId,
          employee,
          leaveType,
          policy,
          today,
          session,
        );
      }
    }

    const balances = await LeaveBalance.find({
      organizationId: auth.organizationId,
      employeeId: employee._id,
    }).sort({ financialYearStart: -1 }).session(session).lean();
    const balanceTypeIds = [...new Set(balances.map((balance) => asId(balance.leaveTypeId)))];
    const balanceTypes = await LeaveType.find({
      organizationId: auth.organizationId,
      _id: { $in: balanceTypeIds },
    }).select('code name classification').session(session).lean();
    const balanceTypesById = new Map(balanceTypes.map((type) => [asId(type._id), type]));

    return balances.map((balance) => ({
      id: asId(balance._id),
      leaveType: balanceTypesById.get(asId(balance.leaveTypeId))?.name ?? 'Unknown leave type',
      leaveTypeId: asId(balance.leaveTypeId),
      classification: balanceTypesById.get(asId(balance.leaveTypeId))?.classification ?? null,
      financialYearStart: dateOnlyString(balance.financialYearStart),
      financialYearEnd: dateOnlyString(balance.financialYearEnd),
      openingHalfDayUnits: balance.openingHalfDayUnits,
      carriedForwardHalfDayUnits: balance.carriedForwardHalfDayUnits,
      carriedForwardExpiresAt: balance.carriedForwardExpiresAt
        ? dateOnlyString(balance.carriedForwardExpiresAt)
        : null,
      accruedHalfDayUnits: balance.accruedHalfDayUnits,
      pendingHalfDayUnits: balance.pendingHalfDayUnits,
      usedHalfDayUnits: balance.usedHalfDayUnits,
      adjustmentHalfDayUnits: balance.adjustmentHalfDayUnits,
      expiredHalfDayUnits: balance.expiredHalfDayUnits,
      availableHalfDayUnits: availableUnits(balance),
    }));
  });
}

export async function adjustLeaveBalance(auth, data) {
  try {
    return await withTransaction(async (session) => {
    const existingTransaction = await LeaveBalanceTransaction.findOne({
      organizationId: auth.organizationId,
      idempotencyKey: data.idempotencyKey,
    }).session(session).lean();
    if (existingTransaction) {
      throw httpError(409, 'This balance adjustment key has already been used');
    }

    const [employee, leaveType] = await Promise.all([
      Employee.findOne({
        _id: data.employeeId,
        organizationId: auth.organizationId,
        employmentStatus: { $ne: 'terminated' },
      }).session(session),
      LeaveType.findOne({
        _id: data.leaveTypeId,
        organizationId: auth.organizationId,
        classification: 'paid',
        status: 'active',
      }).session(session),
    ]);
    if (!employee) throw httpError(404, 'Employee not found');
    if (!leaveType) throw httpError(400, 'An active paid leave type is required');

    const policy = await getPolicyForEmployee(
      auth.organizationId,
      employee,
      leaveType._id,
      indiaToday(),
      session,
    );
    const balance = await ensureBalance(
      auth.organizationId,
      employee,
      leaveType,
      policy,
      indiaToday(),
      session,
    );
    await LeaveBalance.updateOne({
      _id: balance._id,
      organizationId: auth.organizationId,
    }, {
      $inc: { adjustmentHalfDayUnits: data.amountHalfDayUnits },
    }, { session });
    await createBalanceTransaction({
      organizationId: auth.organizationId,
      balanceId: balance._id,
      employeeId: employee._id,
      leaveTypeId: leaveType._id,
      transactionType: 'manual_adjustment',
      balanceBucket: 'adjustment',
      amountHalfDayUnits: data.amountHalfDayUnits,
      referenceType: 'manual_adjustment',
      idempotencyKey: data.idempotencyKey,
      createdByUserId: auth.userId,
      note: data.note,
    }, session);
    const updated = await LeaveBalance.findById(balance._id).session(session).lean();
    return {
      id: asId(updated._id),
      employee: formatEmployee(employee),
      leaveType: leaveType.name,
      adjustmentHalfDayUnits: updated.adjustmentHalfDayUnits,
      availableHalfDayUnits: availableUnits(updated),
    };
    });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(409, 'This balance adjustment key has already been used');
    }
    throw error;
  }
}
