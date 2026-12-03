import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { initialPermissions, rolePermissionKeys } from '../src/constants/permissions.js';
import { Organization, Permission, Role } from '../src/models/index.js';

async function syncRbac() {
  await connectDatabase();

  const permissionsByKey = new Map();
  for (const permission of initialPermissions) {
    const saved = await Permission.findOneAndUpdate(
      { key: permission.key },
      { $set: permission },
      { upsert: true, returnDocument: 'after', runValidators: true },
    );
    permissionsByKey.set(saved.key, saved._id);
  }

  const organizations = await Organization.find({}).select('_id name').lean();
  let rolesUpdated = 0;

  for (const organization of organizations) {
    const roles = await Role.find({ organizationId: organization._id });
    for (const role of roles) {
      const permissionKeys = rolePermissionKeys[role.key];
      if (!permissionKeys) continue;

      role.permissionIds = permissionKeys
        .map((permissionKey) => permissionsByKey.get(permissionKey))
        .filter(Boolean);
      await role.save();
      rolesUpdated += 1;
    }
  }

  console.info(
    `Synced ${initialPermissions.length} permissions across ${organizations.length} organizations; updated ${rolesUpdated} roles.`,
  );
}

syncRbac()
  .catch((error) => {
    console.error(`RBAC synchronization failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
