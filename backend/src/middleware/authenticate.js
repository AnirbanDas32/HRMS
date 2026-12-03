import mongoose from 'mongoose';
import { getAuthenticatedUser } from '../services/authService.js';
import { verifyAccessToken } from '../utils/authTokens.js';
import { httpError } from '../utils/httpError.js';

export async function authenticate(request, _response, next) {
  const authorization = request.get('authorization');
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    next(httpError(401, 'Authentication is required'));
    return;
  }

  let claims;
  try {
    claims = verifyAccessToken(match[1]);
  } catch {
    next(httpError(401, 'Authentication is required'));
    return;
  }

  if (
    !mongoose.isValidObjectId(claims.sub)
    || !mongoose.isValidObjectId(claims.organizationId)
  ) {
    next(httpError(401, 'Authentication is required'));
    return;
  }

  const authenticatedUser = await getAuthenticatedUser(claims.sub, claims.organizationId);
  request.auth = authenticatedUser.auth;
  request.user = authenticatedUser.user;
  next();
}

export function requireOrganizationAdmin(request, _response, next) {
  if (!['organization-admin', 'super-admin'].includes(request.auth?.roleKey)) {
    next(httpError(403, 'Organization administrator access is required'));
    return;
  }

  next();
}

export function requirePermission(permissionKey) {
  return function requirePermissionMiddleware(request, _response, next) {
    if (!request.auth?.permissions?.includes(permissionKey)) {
      next(httpError(403, 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
}
