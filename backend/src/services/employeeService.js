import { Employee } from '../models/index.js';
import { httpError } from '../utils/httpError.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatEmployee(employee, managersById) {
  const manager = employee.managerId
    ? managersById.get(employee.managerId.toString())
    : null;

  return {
    id: employee._id.toString(),
    employeeNumber: employee.employeeNumber,
    firstName: employee.firstName,
    lastName: employee.lastName,
    displayName: `${employee.firstName} ${employee.lastName}`,
    workEmail: employee.workEmail,
    department: employee.department,
    jobTitle: employee.jobTitle,
    employmentStatus: employee.employmentStatus,
    hireDate: employee.hireDate,
    manager: manager
      ? {
        id: manager._id.toString(),
        employeeNumber: manager.employeeNumber,
        displayName: `${manager.firstName} ${manager.lastName}`,
      }
      : null,
  };
}

export async function listEmployees(organizationId, query) {
  const filter = { organizationId };

  if (query.department) filter.department = query.department;
  if (query.status) filter.employmentStatus = query.status;
  if (query.search) {
    const search = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { employeeNumber: search },
      { firstName: search },
      { lastName: search },
      { workEmail: search },
      { department: search },
      { jobTitle: search },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [employees, total, departments] = await Promise.all([
    Employee.find(filter)
      .select('employeeNumber firstName lastName workEmail department jobTitle employmentStatus hireDate managerId')
      .sort({ lastName: 1, firstName: 1, _id: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Employee.countDocuments(filter),
    Employee.distinct('department', { organizationId }),
  ]);

  const managerIds = employees
    .map((employee) => employee.managerId)
    .filter(Boolean);
  const managers = managerIds.length
    ? await Employee.find({
      organizationId,
      _id: { $in: managerIds },
    }).select('employeeNumber firstName lastName').lean()
    : [];
  const managersById = new Map(
    managers.map((manager) => [manager._id.toString(), manager]),
  );

  return {
    employees: employees.map((employee) => formatEmployee(employee, managersById)),
    departments: departments.sort((first, second) => first.localeCompare(second)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getEmployee(organizationId, employeeId) {
  const employee = await Employee.findOne({
    _id: employeeId,
    organizationId,
  })
    .select('employeeNumber firstName lastName workEmail department jobTitle employmentStatus hireDate managerId')
    .lean();

  if (!employee) {
    throw httpError(404, 'Employee not found');
  }

  const managers = employee.managerId
    ? await Employee.find({
      _id: employee.managerId,
      organizationId,
    }).select('employeeNumber firstName lastName').lean()
    : [];
  const managersById = new Map(
    managers.map((manager) => [manager._id.toString(), manager]),
  );

  return formatEmployee(employee, managersById);
}
