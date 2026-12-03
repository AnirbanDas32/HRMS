import mongoose from 'mongoose';
import { getEmployee, listEmployees } from '../services/employeeService.js';
import { httpError } from '../utils/httpError.js';

export async function listEmployeesController(request, response) {
  const result = await listEmployees(request.auth.organizationId, request.validatedQuery);
  response.status(200).json({
    success: true,
    data: result,
  });
}

export async function getEmployeeController(request, response) {
  if (!mongoose.isValidObjectId(request.params.employeeId)) {
    throw httpError(400, 'Employee ID is invalid');
  }

  const employee = await getEmployee(request.auth.organizationId, request.params.employeeId);
  response.status(200).json({
    success: true,
    data: { employee },
  });
}
