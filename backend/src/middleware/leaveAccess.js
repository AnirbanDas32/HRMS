import { httpError } from '../utils/httpError.js';

const leaveAdministratorRoles = new Set([
  'organization-admin',
  'super-admin',
  'hr-admin',
]);

export function requireLeaveAdministrator(request, _response, next) {
  if (!leaveAdministratorRoles.has(request.auth?.roleKey)) {
    next(httpError(403, 'Leave administrator access is required'));
    return;
  }
  next();
}
