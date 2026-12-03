import { ApiError, apiRequest } from '../../../services/apiClient.js'

export { ApiError as AuthApiError }

let sessionRestorePromise

export function restoreSession() {
  if (!sessionRestorePromise) {
    sessionRestorePromise = apiRequest('/auth/refresh', { method: 'POST' })
      .finally(() => {
        sessionRestorePromise = undefined
      })
  }
  return sessionRestorePromise
}

export function login(credentials) {
  return apiRequest('/auth/login', { method: 'POST', body: credentials })
}

export function acceptInvitation(invitation) {
  return apiRequest('/auth/invitations/accept', { method: 'POST', body: invitation })
}

export function createInvitation(accessToken, invitation) {
  return apiRequest('/auth/invitations', {
    method: 'POST',
    body: invitation,
    accessToken,
  })
}

export function logout() {
  return apiRequest('/auth/logout', { method: 'POST' })
}
