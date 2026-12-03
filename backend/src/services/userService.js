import { Role, User } from '../models/index.js';

export async function listUsers(organizationId) {
  const users = await User.find({ organizationId })
    .select('displayName email roleId status lastLoginAt createdAt')
    .sort({ displayName: 1 })
    .lean();
  const roleIds = [...new Set(users.map((user) => user.roleId.toString()))];
  const roles = await Role.find({
    organizationId,
    _id: { $in: roleIds },
  }).select('name key').lean();
  const rolesById = new Map(roles.map((role) => [role._id.toString(), role]));
  return users.map((user) => ({
    id: user._id.toString(),
    displayName: user.displayName,
    email: user.email,
    status: user.status,
    role: rolesById.get(user.roleId.toString()) ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
  }));
}
