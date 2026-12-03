import { environment } from '../config/environment.js';
import {
  acceptInvitation,
  createInvitation,
  login,
  revokeRefreshToken,
  rotateRefreshToken,
} from '../services/authService.js';

const refreshCookieName = 'rmcs_refresh_token';
const refreshCookiePath = '/api/v1/auth';

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: environment.nodeEnv === 'production',
    sameSite: 'strict',
    path: refreshCookiePath,
    maxAge: environment.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  };
}

function setSession(response, session, message) {
  response.cookie(refreshCookieName, session.refreshToken, refreshCookieOptions());
  response.status(200).json({
    success: true,
    message,
    data: {
      accessToken: session.accessToken,
      tokenType: session.tokenType,
      expiresIn: session.expiresIn,
      user: session.user,
    },
  });
}

function clearRefreshCookie(response) {
  response.clearCookie(refreshCookieName, {
    httpOnly: true,
    secure: environment.nodeEnv === 'production',
    sameSite: 'strict',
    path: refreshCookiePath,
  });
}

export async function loginController(request, response) {
  const session = await login(request.validatedBody);
  setSession(response, session, 'Login successful');
}

export async function acceptInvitationController(request, response) {
  const session = await acceptInvitation(request.validatedBody);
  setSession(response, session, 'Invitation accepted');
}

export async function createInvitationController(request, response) {
  const invitation = await createInvitation(request.auth, request.validatedBody);
  response.status(201).json({
    success: true,
    message: 'Invitation link created. Share it securely; the link is shown only once.',
    data: invitation,
  });
}

export async function refreshController(request, response) {
  if (!request.cookies[refreshCookieName]) {
    response.status(204).end();
    return;
  }

  try {
    const session = await rotateRefreshToken(request.cookies[refreshCookieName]);
    setSession(response, session, 'Session refreshed');
  } catch (error) {
    if (error.statusCode === 401) {
      clearRefreshCookie(response);
    }
    throw error;
  }
}

export async function logoutController(request, response) {
  await revokeRefreshToken(request.cookies[refreshCookieName]);
  clearRefreshCookie(response);
  response.status(200).json({
    success: true,
    message: 'Logged out',
  });
}

export function meController(request, response) {
  response.status(200).json({
    success: true,
    data: { user: request.user },
  });
}
