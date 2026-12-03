import { apiRequest } from '../../../services/apiClient.js'

export function getEmployees(accessToken, filters) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== undefined && value !== null) {
      query.set(key, String(value))
    }
  }

  return apiRequest(`/employees?${query}`, { accessToken })
}
