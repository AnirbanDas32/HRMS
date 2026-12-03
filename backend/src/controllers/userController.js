import { listUsers } from '../services/userService.js';

export async function listUsersController(request, response) {
  const users = await listUsers(request.auth.organizationId);
  response.status(200).json({ success: true, data: { users } });
}
